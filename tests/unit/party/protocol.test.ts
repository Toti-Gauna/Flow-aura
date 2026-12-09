import { describe, expect, it } from "vitest";

import { partyFromSearch, partyJoinPath, partyJoinUrl, withParty } from "@/lib/party/links";
import {
  expectedPosition,
  newPartyCode,
  parseClientMessage,
  parseServerMessage,
  PARTY_CODE,
} from "@/lib/party/protocol";

const member = { id: "m-abc123", name: "Sofi", color: "#00ddb3", host: false };
const state = {
  slug: "distrito-neon",
  name: "Distrito Neón",
  part: "1x2",
  position: 42,
  playing: true,
};

describe("protocolo de Watch Party", () => {
  it("los códigos nuevos son de 6 dígitos sin cero adelante", () => {
    expect(newPartyCode(() => 0)).toBe("100000");
    expect(newPartyCode(() => 0.999999)).toBe("999999");
    for (let index = 0; index < 50; index++) expect(newPartyCode()).toMatch(PARTY_CODE);
  });

  it("valida los mensajes del cliente", () => {
    expect(parseClientMessage(JSON.stringify({ t: "join", code: "123456", member }))).toEqual({
      t: "join",
      code: "123456",
      member,
    });
    expect(parseClientMessage(JSON.stringify({ t: "react", kind: "fuego" }))).toEqual({
      t: "react",
      kind: "fuego",
    });
    expect(parseClientMessage(JSON.stringify({ t: "state", state }))).toEqual({
      t: "state",
      state,
    });
    // Código corto, color que no es hex, reacción desconocida, JSON roto.
    expect(parseClientMessage(JSON.stringify({ t: "join", code: "12345", member }))).toBeNull();
    expect(
      parseClientMessage(
        JSON.stringify({ t: "join", code: "123456", member: { ...member, color: "red" } }),
      ),
    ).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: "react", kind: "bostezo" }))).toBeNull();
    expect(parseClientMessage("{")).toBeNull();
  });

  it("valida los mensajes del servidor (texto u objeto)", () => {
    expect(parseServerMessage(JSON.stringify({ t: "ended" }))).toEqual({ t: "ended" });
    expect(parseServerMessage({ t: "error", reason: "full" })).toEqual({
      t: "error",
      reason: "full",
    });
    expect(parseServerMessage({ t: "error", reason: "boom" })).toBeNull();
    expect(parseServerMessage("nada")).toBeNull();
  });

  it("la posición esperada avanza solo si el anfitrión está reproduciendo", () => {
    expect(expectedPosition(state, 1_000, 3_500)).toBeCloseTo(44.5);
    expect(expectedPosition({ ...state, playing: false }, 1_000, 3_500)).toBe(42);
    // Relojes corridos: nunca hacia atrás.
    expect(expectedPosition(state, 5_000, 3_000)).toBe(42);
  });
});

describe("links de Watch Party", () => {
  it("la ruta para sumarse usa query en el sitio estático", () => {
    expect(partyJoinPath("123456", false)).toBe("/party?code=123456");
    expect(partyJoinPath("123456", true)).toBe("/party/?code=123456");
    expect(partyJoinUrl("https://aura.example", "123456")).toMatch(
      /^https:\/\/aura\.example.*\/party\/?\?code=123456$/,
    );
  });

  it("agrega la sala al link del player conservando el episodio", () => {
    expect(withParty("/watch/distrito-neon?t=1&e=2", "123456", true)).toBe(
      "/watch/distrito-neon?t=1&e=2&party=123456&anfitrion=1",
    );
    expect(withParty("/watch/la-pelicula", "123456", false)).toBe(
      "/watch/la-pelicula?party=123456",
    );
    // Un invitado no hereda el rol de anfitrión del link.
    expect(withParty("/watch/x?party=111111&anfitrion=1", "123456", false)).toBe(
      "/watch/x?party=123456",
    );
  });

  it("lee la sala de la URL", () => {
    expect(partyFromSearch("?t=1&e=2&party=123456&anfitrion=1")).toEqual({
      code: "123456",
      host: true,
    });
    expect(partyFromSearch("party=123456")).toEqual({ code: "123456", host: false });
    expect(partyFromSearch("?party=12ab56")).toBeNull();
    expect(partyFromSearch("")).toBeNull();
  });
});
