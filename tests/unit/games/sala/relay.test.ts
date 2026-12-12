import { describe, expect, it } from "vitest";

import type { SalaServerMessage } from "@/lib/games/sala/protocol";
import { SALA_CLOSE_REPLACED, SALA_HOST_GRACE_MS, SalaRelay } from "@/lib/games/sala/relay";

class Peer {
  readonly sent: SalaServerMessage[] = [];
  closedWith: number | null = null;
  private readonly session;

  constructor(relay: SalaRelay, id: string) {
    this.session = relay.open({
      id,
      send: (message) => this.sent.push(message),
      close: (code) => {
        this.closedWith = code ?? 1000;
      },
    });
  }

  send(message: object) {
    this.session.receive(JSON.stringify(message));
  }

  drop() {
    this.session.close();
  }

  last<T extends SalaServerMessage["t"]>(type: T) {
    const found = [...this.sent].reverse().find((message) => message.t === type);
    return found as Extract<SalaServerMessage, { t: T }> | undefined;
  }
}

function setup() {
  let now = 1_000_000;
  const relay = new SalaRelay({ now: () => now, code: () => "ABCD" });
  let count = 0;
  const peer = () => new Peer(relay, `c${count++}`);
  const host = peer();
  host.send({ t: "host", game: "ludo" });
  return { relay, host, peer, advance: (ms: number) => (now += ms) };
}

describe("SalaRelay", () => {
  it("la pantalla abre la sala y los celulares entran con el código", () => {
    const { host, peer } = setup();
    expect(host.last("welcome")).toMatchObject({ code: "ABCD", you: { id: "host", host: true } });

    const ana = peer();
    ana.send({ t: "join", code: "abcd", name: "Ana" });
    const beto = peer();
    beto.send({ t: "join", code: "ABCD", name: "Beto" });

    const room = host.last("room")?.room;
    expect(room?.players.map((player) => player.name)).toEqual(["Ana", "Beto"]);
    expect(new Set(room?.players.map((player) => player.color)).size).toBe(2);
    expect(ana.last("room")?.room.game).toBe("ludo");
  });

  it("reenvía las entradas a la pantalla y el estado a los celulares (público y privado)", () => {
    const { host, peer } = setup();
    const ana = peer();
    ana.send({ t: "join", code: "ABCD", name: "Ana" });
    const beto = peer();
    beto.send({ t: "join", code: "ABCD", name: "Beto" });
    const anaId = ana.last("welcome")!.you.id;

    ana.send({ t: "input", data: { roll: true } });
    expect(host.last("input")).toEqual({ t: "input", from: anaId, data: { roll: true } });

    host.send({ t: "state", data: { turn: 1 } });
    host.send({ t: "state", data: { hand: [3] }, to: anaId });
    expect(beto.last("state")).toEqual({ t: "state", scope: "all", data: { turn: 1 } });
    expect(ana.last("state")).toEqual({ t: "state", scope: "you", data: { hand: [3] } });
    expect(beto.sent.filter((message) => message.t === "state")).toHaveLength(1);
  });

  it("un celular no puede publicar estado ni la pantalla mandar entradas", () => {
    const { host, peer } = setup();
    const ana = peer();
    ana.send({ t: "join", code: "ABCD", name: "Ana" });
    const beto = peer();
    beto.send({ t: "join", code: "ABCD", name: "Beto" });

    ana.send({ t: "state", data: { trampa: true } });
    expect(beto.last("state")).toBeUndefined();
    host.send({ t: "input", data: 1 });
    expect(host.last("input")).toBeUndefined();
  });

  it("quien vuelve con su token recupera el lugar y el último estado", () => {
    const { host, peer } = setup();
    const ana = peer();
    ana.send({ t: "join", code: "ABCD", name: "Ana" });
    const { id, token } = ana.last("welcome")!.you;
    host.send({ t: "state", data: { turn: 4 } });
    host.send({ t: "state", data: { hand: [1, 2] }, to: id });

    ana.drop();
    expect(host.last("room")?.room.players[0]).toMatchObject({ id, connected: false });

    const again = peer();
    again.send({ t: "join", code: "ABCD", name: "Otra", token });
    expect(again.last("welcome")?.you.id).toBe(id);
    expect(again.sent.filter((message) => message.t === "state")).toEqual([
      { t: "state", scope: "all", data: { turn: 4 } },
      { t: "state", scope: "you", data: { hand: [1, 2] } },
    ]);
    expect(host.last("room")?.room.players).toHaveLength(1);
  });

  it("el mismo token en otro dispositivo reemplaza la sesión anterior", () => {
    const { peer } = setup();
    const ana = peer();
    ana.send({ t: "join", code: "ABCD", name: "Ana" });
    const other = peer();
    other.send({ t: "join", code: "ABCD", name: "Ana", token: ana.last("welcome")!.you.token });
    expect(ana.closedWith).toBe(SALA_CLOSE_REPLACED);
    // El cierre del socket viejo no saca del lugar a la sesión nueva.
    ana.drop();
    expect(other.last("room")?.room.players[0]?.connected).toBe(true);
  });

  it("la pantalla recupera su sala y, al cambiar de juego, se limpia el estado", () => {
    const { host, peer, relay } = setup();
    const ana = peer();
    ana.send({ t: "join", code: "ABCD", name: "Ana" });
    host.send({ t: "state", data: { turn: 1 } });
    const { token } = host.last("welcome")!.you;
    host.drop();
    expect(ana.last("room")?.room.host).toBe(false);

    const back = peer();
    back.send({ t: "host", game: "gran-barrio", resume: { code: "ABCD", token } });
    expect(relay.roomCount).toBe(1);
    expect(ana.last("room")?.room).toMatchObject({ game: "gran-barrio", host: true });
    expect(back.last("room")?.room.players).toHaveLength(1);

    const late = peer();
    late.send({ t: "join", code: "ABCD", name: "Beto" });
    expect(late.last("state")).toBeUndefined();
  });

  it("rechaza códigos que no existen, nombres bloqueados y la sala llena", () => {
    const { peer } = setup();
    const lost = peer();
    lost.send({ t: "join", code: "ZZZZ", name: "Ana" });
    expect(lost.last("error")?.reason).toBe("not-found");

    for (let i = 0; i < 8; i++) peer().send({ t: "join", code: "ABCD", name: `J${i}` });
    const ninth = peer();
    ninth.send({ t: "join", code: "ABCD", name: "Nueve" });
    expect(ninth.last("error")?.reason).toBe("full");

    const broken = peer();
    broken.send({ nada: true });
    expect(broken.last("error")?.reason).toBe("invalid");
  });

  it("frena a un celular que manda demasiado", () => {
    const { host, peer } = setup();
    const ana = peer();
    ana.send({ t: "join", code: "ABCD", name: "Ana" });
    for (let i = 0; i < 60; i++) ana.send({ t: "input", data: i });
    expect(ana.last("error")?.reason).toBe("slow-down");
    expect(host.sent.filter((message) => message.t === "input")).toHaveLength(40);
  });

  it("la pantalla puede sacar a alguien y cerrar la sala", () => {
    const { host, peer, relay } = setup();
    const ana = peer();
    ana.send({ t: "join", code: "ABCD", name: "Ana" });
    const beto = peer();
    beto.send({ t: "join", code: "ABCD", name: "Beto" });

    host.send({ t: "kick", id: ana.last("welcome")!.you.id });
    expect(ana.last("ended")).toBeDefined();
    expect(host.last("room")?.room.players.map((player) => player.name)).toEqual(["Beto"]);

    host.send({ t: "end" });
    expect(beto.last("ended")).toBeDefined();
    expect(relay.roomCount).toBe(0);
  });

  it("cierra la sala si la pantalla no vuelve", () => {
    const { host, peer, relay, advance } = setup();
    const ana = peer();
    ana.send({ t: "join", code: "ABCD", name: "Ana" });
    host.drop();
    advance(SALA_HOST_GRACE_MS - 1);
    relay.sweep();
    expect(relay.roomCount).toBe(1);
    advance(1);
    relay.sweep();
    expect(relay.roomCount).toBe(0);
    expect(ana.last("ended")).toBeDefined();
  });
});
