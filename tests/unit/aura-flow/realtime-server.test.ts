// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { WebSocket as WsClient } from "ws";

import type { ServerMessage } from "@/lib/games/aura-flow/protocol";
import { createWsTransport } from "@/lib/games/aura-flow/realtime/ws-transport";
import { parseServerMessage, type PartyServerMessage } from "@/lib/party/protocol";
import { isOriginAllowed } from "@/services/realtime/src/origin";
import { createRealtimeServer, type RealtimeServer } from "@/services/realtime/src/server";

import { TestClient } from "./helpers";

/** Espera hasta que el cliente reciba un mensaje que cumpla la condición. */
async function waitFor<T extends ServerMessage["type"]>(
  client: TestClient,
  type: T,
  predicate: (m: Extract<ServerMessage, { type: T }>) => boolean = () => true,
  timeoutMs = 3_000,
): Promise<Extract<ServerMessage, { type: T }>> {
  const started = Date.now();
  for (;;) {
    const found = client.all(type).find(predicate);
    if (found) return found;
    if (Date.now() - started > timeoutMs) throw new Error(`Timeout esperando ${type}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** Cliente WebSocket real, ya con el socket abierto. */
async function connect(url: string): Promise<TestClient> {
  const client = new TestClient(createWsTransport({ url }));
  const started = Date.now();
  while (client.transport.status !== "open") {
    if (Date.now() - started > 3_000) throw new Error("No se pudo abrir el WebSocket");
    await new Promise((r) => setTimeout(r, 5));
  }
  return client;
}

describe("servicio realtime (WebSocket real)", () => {
  let server: RealtimeServer;
  let url: string;

  beforeAll(async () => {
    server = createRealtimeServer({
      port: 0,
      host: "127.0.0.1",
      production: false,
      allowedOrigins: [],
      gateway: {
        timings: { roundIntroMs: 50, choosingMs: 5_000, revealMs: 50, drawerGraceMs: 10_000 },
      },
    });
    const port = await server.start();
    url = `ws://127.0.0.1:${port}`;
  });

  afterAll(() => server.stop());

  it("responde /health", async () => {
    const response = await fetch(`${url.replace("ws", "http")}/health`);
    expect(await response.json()).toMatchObject({ ok: true });
  });

  it("partida real: el trazo llega a la TV con p95 < 150 ms y el acierto cierra la ronda", async () => {
    const board = await connect(url);
    board.send({ type: "room.create", settings: { rounds: 2 } });
    const { code } = await waitFor(board, "welcome");

    const phones = await Promise.all([connect(url), connect(url), connect(url)]);
    phones.forEach((phone, i) => phone.send({ type: "join", code, name: `P${i}`, color: i }));
    await waitFor(board, "room.state", (m) => m.view.players.length === 3);

    phones[0]!.send({ type: "game.start" });
    const choosing = await waitFor(board, "room.state", (m) => m.view.phase === "CHOOSING");
    const drawerId = choosing.view.round!.drawerId;
    const drawer = phones.find((p) => p.last("welcome")!.playerId === drawerId)!;
    const guesser = phones.find((p) => p !== drawer)!;
    drawer.send({ type: "word.choose", index: 1 });
    await waitFor(board, "room.state", (m) => m.view.phase === "DRAWING");
    const word = (await waitFor(drawer, "room.state", (m) => m.view.round?.word != null)).view
      .round!.word!;

    const sentAt = new Map<number, number>();
    const receivedAt = new Map<number, number>();
    board.transport.onMessage((m) => {
      if (m.type === "stroke.relay") receivedAt.set(m.chunk.seq, performance.now());
    });
    for (let seq = 0; seq < 60; seq++) {
      sentAt.set(seq, performance.now());
      drawer.send({
        type: "stroke.chunk",
        chunk: {
          strokeId: "s1",
          seq,
          tool: "pen",
          color: 1,
          size: 2,
          points: [seq, seq, seq + 1, seq + 1],
        },
      });
      await new Promise((r) => setTimeout(r, 8));
    }
    await waitFor(board, "stroke.relay", (m) => m.chunk.seq === 59);
    const latencies = [...sentAt].map(([seq, t]) => receivedAt.get(seq)! - t).sort((a, b) => a - b);
    const p95 = latencies[Math.floor(latencies.length * 0.95)]!;
    expect(latencies).toHaveLength(60);
    expect(p95).toBeLessThan(150);

    guesser.send({ type: "guess", text: word });
    const reveal = await waitFor(board, "room.state", (m) => m.view.phase === "REVEAL");
    expect(reveal.view.round!.word).toBe(word);
    expect(
      board.all("room.state").some((m) => m.view.phase === "DRAWING" && m.view.round!.word),
    ).toBe(false);

    // Reconexión real: se cierra el socket del adivinador y vuelve con su token.
    const { token, playerId } = guesser.last("welcome")!;
    guesser.transport.close();
    await waitFor(board, "room.state", (m) =>
      m.view.players.some((p) => p.id === playerId && !p.connected),
    );
    const back = await connect(url);
    back.send({ type: "resume", code, token: token! });
    expect((await waitFor(back, "welcome")).playerId).toBe(playerId);
    await waitFor(board, "room.state", (m) => m.view.players.every((p) => p.connected));

    for (const client of [board, drawer, back, ...phones]) client.transport.close();
  });

  it("8 celulares reales juegan una partida completa con reconexiones en plena ronda", async () => {
    const board = await connect(url);
    board.send({ type: "room.create", settings: { rounds: 8 } });
    const { code } = await waitFor(board, "welcome");
    let phones = await Promise.all(Array.from({ length: 8 }, () => connect(url)));
    phones.forEach((phone, i) => phone.send({ type: "join", code, name: `P${i}`, color: i }));
    await waitFor(board, "room.state", (m) => m.view.players.length === 8);
    const idOf = (phone: TestClient) => phone.last("welcome")!.playerId!;

    phones[0]!.send({ type: "game.start" });
    for (let round = 0; round < 8; round++) {
      const choosing = await waitFor(
        board,
        "room.state",
        (m) => m.view.phase === "CHOOSING" && m.view.roundsPlayed === round,
        5_000,
      );
      const drawerId = choosing.view.round!.drawerId;
      let drawer = phones.find((p) => idOf(p) === drawerId)!;
      drawer.send({ type: "word.choose", index: 0 });
      const drawing = await waitFor(
        drawer,
        "room.state",
        (m) => m.view.phase === "DRAWING" && m.view.round?.word != null,
      );
      const word = drawing.view.round!.word!;
      for (let seq = 0; seq < 10; seq++) {
        drawer.send({
          type: "stroke.chunk",
          chunk: { strokeId: `r${round}`, seq, tool: "pen", color: 1, size: 2, points: [seq, seq] },
        });
      }
      drawer.send({ type: "stroke.end", strokeId: `r${round}` });
      await waitFor(board, "stroke.ended", (m) => m.strokeId === `r${round}`);

      if (round === 2 || round === 5) {
        // Se cae el socket de quien dibuja y de un adivinador; vuelven con su token.
        const guesser = phones.find((p) => p !== drawer)!;
        const back = await Promise.all(
          [drawer, guesser].map(async (lost) => {
            const { token } = lost.last("welcome")!;
            lost.transport.close();
            const fresh = await connect(url);
            fresh.send({ type: "resume", code, token: token! });
            await waitFor(fresh, "welcome");
            return [lost, fresh] as const;
          }),
        );
        phones = phones.map((p) => back.find(([lost]) => lost === p)?.[1] ?? p);
        drawer = phones.find((p) => idOf(p) === drawerId)!;
        // El dibujo de la ronda sigue entero para quien vuelve.
        expect(drawer.last("board.checkpoint")!.strokes).toHaveLength(1);
        await waitFor(board, "room.state", (m) => m.view.players.every((p) => p.connected));
        expect(board.last("room.state")!.view.phase).toBe("DRAWING");
      }

      // Acierta alguien distinto cada ronda (el anti-spam limita 3 intentos/s por persona).
      const solver = phones.filter((p) => p !== drawer)[round % 7]!;
      solver.send({ type: "guess", text: word });
      await waitFor(board, "guess.solved", () => board.all("guess.solved").length === round + 1);
    }

    const results = await waitFor(board, "room.state", (m) => m.view.phase === "RESULTS", 5_000);
    expect(results.view.result).toMatchObject({ solvedCount: 8, roundsPlayed: 8 });
    expect(results.view.players).toHaveLength(8);
    for (const client of [board, ...phones]) client.transport.close();
  });

  it("un cierre del servidor por expulsión es definitivo: el transporte no reconecta", async () => {
    const board = await connect(url);
    board.send({ type: "room.create" });
    const { code } = await waitFor(board, "welcome");
    const phone = await connect(url);
    phone.send({ type: "join", code, name: "Ana", color: 0 });
    const { playerId } = await waitFor(phone, "welcome");
    board.send({ type: "player.kick", playerId: playerId! });
    await waitFor(phone, "kicked");
    const started = Date.now();
    while (phone.transport.status !== "closed" && Date.now() - started < 3_000) {
      await new Promise((r) => setTimeout(r, 5));
    }
    expect(phone.transport.status).toBe("closed");
    expect(phone.transport.closeCode).toBe(4001);
    await new Promise((r) => setTimeout(r, 400));
    expect(phone.transport.status).toBe("closed");
    board.transport.close();
  });

  it("rechaza mensajes binarios y respeta maxPayload", async () => {
    const ws = new WsClient(url);
    await new Promise((resolve) => ws.once("open", resolve));
    const closed = new Promise<number>((resolve) => ws.once("close", (code) => resolve(code)));
    ws.send(Buffer.alloc(32 * 1024));
    expect(await closed).toBe(1009);
  });

  it("Watch Party en /party: el estado y las reacciones viajan por el WebSocket real", async () => {
    const open = async () => {
      const ws = new WsClient(`${url}/party`);
      const inbox: PartyServerMessage[] = [];
      ws.on("message", (data) => {
        const message = parseServerMessage(String(data));
        if (message) inbox.push(message);
      });
      await new Promise((resolve) => ws.once("open", resolve));
      return { ws, inbox, send: (message: object) => ws.send(JSON.stringify(message)) };
    };
    const until = async (check: () => boolean) => {
      const started = Date.now();
      while (!check()) {
        if (Date.now() - started > 3_000) throw new Error("Timeout en /party");
        await new Promise((r) => setTimeout(r, 5));
      }
    };
    const member = (id: string, host: boolean) => ({ id, name: id, color: "#00ddb3", host });
    const state = {
      slug: "distrito-neon",
      name: "Distrito Neón",
      part: "1x1",
      position: 8,
      playing: true,
    };

    const host = await open();
    host.send({ t: "join", code: "424242", member: member("host-1", true) });
    await until(() => host.inbox.some((message) => message.t === "presence"));
    host.send({ t: "state", state });

    const guest = await open();
    guest.send({ t: "join", code: "424242", member: member("guest-1", false) });
    await until(() => guest.inbox.some((message) => message.t === "state"));
    expect(guest.inbox.find((message) => message.t === "state")).toEqual({ t: "state", state });

    guest.send({ t: "react", kind: "aplauso" });
    await until(() => host.inbox.some((message) => message.t === "react"));
    const health = await fetch(`${url.replace("ws", "http")}/health`).then((r) => r.json());
    expect(health).toMatchObject({ parties: 1 });

    host.send({ t: "leave" });
    await until(() => guest.inbox.some((message) => message.t === "ended"));
    host.ws.close();
    guest.ws.close();
  });
});

describe("política de origen", () => {
  const dev = { production: false, allowedOrigins: [] };
  const prod = { production: true, allowedOrigins: ["https://flow-aura.app"] };

  it("en desarrollo acepta la red local y clientes sin Origin", () => {
    expect(isOriginAllowed("http://localhost:3000", dev)).toBe(true);
    expect(isOriginAllowed("http://192.168.0.23:3000", dev)).toBe(true);
    expect(isOriginAllowed("http://172.20.1.5:3000", dev)).toBe(true);
    expect(isOriginAllowed(undefined, dev)).toBe(true);
    expect(isOriginAllowed("https://evil.example", dev)).toBe(false);
    expect(isOriginAllowed("http://172.40.1.5", dev)).toBe(false);
  });

  it("en producción solo acepta la lista explícita", () => {
    expect(isOriginAllowed("https://flow-aura.app", prod)).toBe(true);
    expect(isOriginAllowed("http://localhost:3000", prod)).toBe(false);
    expect(isOriginAllowed(undefined, prod)).toBe(false);
  });

  it("el servidor corta el handshake de orígenes no permitidos", async () => {
    const strict = createRealtimeServer({ port: 0, host: "127.0.0.1", ...prod });
    const port = await strict.start();
    const rejected = await new Promise<number>((resolve) => {
      const ws = new WsClient(`ws://127.0.0.1:${port}`, { origin: "https://evil.example" });
      ws.once("unexpected-response", (_req, res) => resolve(res.statusCode ?? 0));
      ws.once("open", () => resolve(101));
    });
    const accepted = await new Promise<boolean>((resolve) => {
      const ws = new WsClient(`ws://127.0.0.1:${port}`, { origin: "https://flow-aura.app" });
      ws.once("open", () => {
        ws.close();
        resolve(true);
      });
      ws.once("error", () => resolve(false));
    });
    await strict.stop();
    expect(rejected).toBe(401);
    expect(accepted).toBe(true);
  });
});
