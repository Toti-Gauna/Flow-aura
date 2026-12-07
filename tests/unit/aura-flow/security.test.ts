// @vitest-environment node
import { createHash, createHmac } from "node:crypto";
import type { IncomingMessage } from "node:http";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { hmacSha256, sha256, timingSafeEqual, toHex } from "@/lib/games/aura-flow/crypto/hmac";
import { Gateway } from "@/lib/games/aura-flow/engine/gateway";
import { JoinGuard } from "@/lib/games/aura-flow/engine/join-guard";
import { TokenSigner } from "@/lib/games/aura-flow/engine/tokens";
import type { Connection } from "@/lib/games/aura-flow/engine/types";
import type { ServerMessage } from "@/lib/games/aura-flow/protocol";
import { secureToken } from "@/lib/games/aura-flow/random";
import { sanitizeName } from "@/lib/games/aura-flow/state-machine";
import { loadConfig } from "@/services/realtime/src/config";
import { clientAddress } from "@/services/realtime/src/server";

import { flush, ManualClock } from "./helpers";

describe("SHA-256 y HMAC en TypeScript puro", () => {
  it("coinciden con node:crypto para largos de todo tipo", () => {
    for (const length of [0, 1, 3, 55, 56, 63, 64, 65, 119, 120, 1000]) {
      const data = Uint8Array.from({ length }, (_, i) => (i * 31 + length) & 0xff);
      expect(toHex(sha256(data))).toBe(createHash("sha256").update(data).digest("hex"));
    }
    const longKey = "k".repeat(100);
    for (const [key, message] of [
      ["secreto", "player|ABCD|0123"],
      [longKey, "ñandú 🎨"],
      ["", ""],
    ] as const) {
      expect(toHex(hmacSha256(key, message))).toBe(
        createHmac("sha256", key).update(message).digest("hex"),
      );
    }
  });

  it("compara en tiempo constante", () => {
    expect(timingSafeEqual("abc", "abc")).toBe(true);
    expect(timingSafeEqual("abc", "abd")).toBe(false);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });
});

describe("tokens firmados", () => {
  const signer = new TokenSigner("un-secreto-bastante-largo");

  it("un token vale solo para su sala y su rol", () => {
    const token = signer.issue("player", "ABCD", secureToken());
    expect(token).toMatch(/^[0-9a-f]{48}$/);
    expect(signer.verify(token, "player", "ABCD")).toBe(true);
    expect(signer.verify(token, "player", "WXYZ")).toBe(false);
    expect(signer.verify(token, "board", "ABCD")).toBe(false);
    expect(new TokenSigner("otro-secreto-igual-de-largo").verify(token, "player", "ABCD")).toBe(
      false,
    );
  });

  it("descarta tokens alterados o con otro formato", () => {
    const token = signer.issue("player", "ABCD", secureToken());
    const flipped = token.slice(0, -1) + (token.endsWith("0") ? "1" : "0");
    expect(signer.verify(flipped, "player", "ABCD")).toBe(false);
    expect(signer.verify(token.toUpperCase(), "player", "ABCD")).toBe(false);
    expect(signer.verify("", "player", "ABCD")).toBe(false);
  });

  it("exige un secreto y entropía razonables", () => {
    expect(() => new TokenSigner("corto")).toThrow();
    expect(() => signer.issue("player", "ABCD", "zz")).toThrow();
  });
});

describe("freno a la fuerza bruta", () => {
  const options = { maxFailures: 3, windowMs: 60_000, blockMs: 300_000 };

  it("bloquea tras N fallos dentro de la ventana y libera al vencer", () => {
    const guard = new JoinGuard(options);
    expect(guard.fail("ip", 0)).toBe(false);
    expect(guard.fail("ip", 1_000)).toBe(false);
    expect(guard.fail("ip", 2_000)).toBe(true);
    expect(guard.retryAfter("ip", 2_000)).toBe(300_000);
    expect(guard.retryAfter("otra", 2_000)).toBe(0);
    expect(guard.retryAfter("ip", 302_000)).toBe(0);
  });

  it("los fallos viejos no suman y el barrido olvida orígenes inactivos", () => {
    const guard = new JoinGuard(options);
    guard.fail("ip", 0);
    guard.fail("ip", 10_000);
    expect(guard.fail("ip", 70_001)).toBe(false);
    guard.sweep(200_000);
    expect(guard.size).toBe(0);
  });
});

describe("gateway: entrada a salas", () => {
  let clock: ManualClock;
  let gateway: Gateway;
  let codes: string[];

  beforeEach(() => {
    clock = new ManualClock();
    codes = ["FUCK", "KWTR", "BCDF"];
    gateway = new Gateway({
      now: () => clock.now,
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
      newRoomCode: () => codes.shift() ?? "ZZZZ",
      joinGuard: { maxFailures: 4, windowMs: 60_000, blockMs: 120_000 },
    });
  });

  afterEach(() => gateway.shutdown());

  function connect(remote: string) {
    const inbox: ServerMessage[] = [];
    const conn: Connection = {
      id: Math.random().toString(16).slice(2),
      remote,
      send: (message) => inbox.push(message),
      close: () => {},
    };
    const session = gateway.open(conn);
    const errors = () => inbox.flatMap((m) => (m.type === "error" ? [m.code] : []));
    return { session, inbox, errors };
  }

  it("los códigos de sala nunca forman una mala palabra", () => {
    expect(gateway.createRoom().code).toBe("KWTR");
  });

  it("muchos códigos inexistentes desde la misma IP la bloquean un rato", async () => {
    const room = gateway.createRoom();
    const attacker = connect("10.0.0.1");
    for (const code of ["AAAA", "BBBB", "CCCC", "DDDD", room.code]) {
      attacker.session.receive({ type: "join", code, name: "X", color: 0 });
    }
    await flush();
    expect(attacker.errors()).toEqual([
      "room_not_found",
      "room_not_found",
      "room_not_found",
      "room_not_found",
      "too_many_attempts",
    ]);
    // Una conexión nueva desde la misma IP sigue bloqueada; otra IP no.
    const again = connect("10.0.0.1");
    again.session.receive({ type: "join", code: room.code, name: "X", color: 0 });
    expect(again.errors()).toEqual(["too_many_attempts"]);
    const neighbor = connect("10.0.0.2");
    neighbor.session.receive({ type: "join", code: room.code, name: "Ana", color: 0 });
    expect(neighbor.inbox.some((m) => m.type === "welcome")).toBe(true);

    await clock.advance(120_000);
    const later = connect("10.0.0.1");
    later.session.receive({ type: "join", code: room.code, name: "Beto", color: 1 });
    expect(later.inbox.some((m) => m.type === "welcome")).toBe(true);
  });

  it("tokens inventados o de otra sala no reanudan y cuentan como fallo", () => {
    const room = gateway.createRoom();
    const other = gateway.createRoom();
    const phone = connect("10.0.0.3");
    phone.session.receive({ type: "join", code: other.code, name: "Ana", color: 0 });
    const token = phone.inbox.find((m) => m.type === "welcome")!;
    expect(token.type === "welcome" && token.token).toMatch(/^[0-9a-f]{48}$/);

    const thief = connect("10.0.0.4");
    thief.session.receive({
      type: "resume",
      code: room.code,
      token: (token as { token: string }).token,
    });
    thief.session.receive({ type: "resume", code: room.code, token: "a".repeat(48) });
    thief.session.receive({ type: "board.attach", code: room.code, token: "b".repeat(48) });
    expect(thief.errors()).toEqual(["invalid_token", "invalid_token", "invalid_token"]);
    thief.session.receive({ type: "resume", code: room.code, token: "c".repeat(48) });
    thief.session.receive({ type: "resume", code: room.code, token: "c".repeat(48) });
    expect(thief.errors().at(-1)).toBe("too_many_attempts");
  });
});

describe("nombres", () => {
  it("un nombre ofensivo se reemplaza por el genérico", () => {
    expect(sanitizeName("Boludo", 3)).toBe("Jugador 3");
    expect(sanitizeName("el F.U.C.K", 2)).toBe("Jugador 2");
    expect(sanitizeName("MIERDAAA", 1)).toBe("Jugador 1");
    expect(sanitizeName("Ana Fortuna", 1)).toBe("Ana Fortuna");
    expect(sanitizeName("Forrest", 1)).toBe("Forrest");
  });
});

describe("configuración del servicio", () => {
  it("en producción exige orígenes y secreto de tokens", () => {
    const base = { NODE_ENV: "production", ALLOWED_ORIGINS: "https://flow.example" };
    expect(() => loadConfig(base)).toThrow(/TOKEN_SECRET/);
    const config = loadConfig({ ...base, TOKEN_SECRET: "x".repeat(32), TRUST_PROXY: "true" });
    expect(config).toMatchObject({ trustProxy: true, tokenSecret: "x".repeat(32) });
  });

  it("toma la IP real solo si confía en el proxy", () => {
    const req = {
      headers: { "fly-client-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1, 10.0.0.1" },
      socket: { remoteAddress: "10.0.0.9" },
    } as unknown as IncomingMessage;
    expect(clientAddress(req, true)).toBe("203.0.113.7");
    expect(clientAddress(req, false)).toBe("10.0.0.9");
    const forwarded = { ...req, headers: { "x-forwarded-for": "198.51.100.1, 10.0.0.1" } };
    expect(clientAddress(forwarded as unknown as IncomingMessage, true)).toBe("198.51.100.1");
  });
});
