import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  AuraFlowClient,
  type ClientEvent,
  type Intent,
} from "@/lib/games/aura-flow/client/session";
import {
  createMemoryStore,
  storageKeys,
  type KeyValueStore,
} from "@/lib/games/aura-flow/client/storage";
import {
  createMemoryHub,
  type MemoryHub,
  type MemoryTransport,
} from "@/lib/games/aura-flow/realtime/memory-transport";

import { flush, ManualClock } from "./helpers";

let clock: ManualClock;
let hub: MemoryHub;
const clients: AuraFlowClient[] = [];

beforeEach(() => {
  clock = new ManualClock();
  hub = createMemoryHub({
    now: () => clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    newSeed: () => 3,
  });
});

afterEach(() => {
  for (const client of clients.splice(0)) client.dispose();
  hub.dispose();
});

function open(intent: Intent, store: KeyValueStore = createMemoryStore()) {
  const transport = hub.connect();
  const client = new AuraFlowClient({ transport, store, intent, now: () => clock.now });
  client.start();
  const events: ClientEvent[] = [];
  client.onEvent((event) => events.push(event));
  clients.push(client);
  return { client, transport, store, events };
}

async function boardWithRoom() {
  const board = open({ kind: "board" });
  await flush();
  const code = board.client.getState().code!;
  return { ...board, code };
}

async function joinedPhone(code: string, name = "Ana", color = 1, store = createMemoryStore()) {
  const phone = open({ kind: "player", code }, store);
  await flush();
  phone.client.join({ name, color });
  await flush();
  return phone;
}

describe("AuraFlowClient", () => {
  it("la TV crea una sala y guarda su identidad", async () => {
    const { client, store, code } = await boardWithRoom();
    const state = client.getState();
    expect(state).toMatchObject({ stage: "in-room", role: "board", playerId: null });
    expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
    expect(state.view?.phase).toBe("LOBBY");
    expect(JSON.parse(store.get(storageKeys.board)!)).toMatchObject({ code });
  });

  it("la TV recargada vuelve a la misma sala con su token", async () => {
    const first = await boardWithRoom();
    await joinedPhone(first.code);
    first.client.dispose();

    const again = open({ kind: "board" }, first.store);
    await flush();
    expect(again.client.getState().code).toBe(first.code);
    expect(again.client.getState().view?.players).toHaveLength(1);
    expect(hub.gateway.roomCount).toBe(1);
  });

  it("si la sala guardada ya no existe, la TV crea otra", async () => {
    const store = createMemoryStore({
      [storageKeys.board]: JSON.stringify({ code: "ZZZZ", token: "a".repeat(48) }),
    });
    const board = open({ kind: "board" }, store);
    await flush();
    const code = board.client.getState().code!;
    expect(code).not.toBe("ZZZZ");
    expect(JSON.parse(store.get(storageKeys.board)!).code).toBe(code);
  });

  it("un celular sin token pide nombre, entra y guarda token y perfil", async () => {
    const { code } = await boardWithRoom();
    const phone = open({ kind: "player", code });
    await flush();
    expect(phone.client.getState().stage).toBe("entry");

    phone.client.join({ name: "Ana", color: 2 });
    expect(phone.client.getState().stage).toBe("joining");
    await flush();
    const state = phone.client.getState();
    expect(state).toMatchObject({ stage: "in-room", role: "player" });
    expect(state.view?.hostId).toBe(state.playerId);
    expect(phone.store.get(storageKeys.player(code))).toMatch(/^[0-9a-f]{48}$/);
    expect(phone.client.savedProfile()).toEqual({ name: "Ana", color: 2 });
  });

  it("un celular recargado se reanuda solo, sin volver a pedir nombre", async () => {
    const { code, client: board } = await boardWithRoom();
    const first = await joinedPhone(code);
    const playerId = first.client.getState().playerId;
    first.client.dispose();
    await flush();
    expect(board.getState().view?.players[0]?.connected).toBe(false);

    const again = open({ kind: "player", code }, first.store);
    await flush();
    expect(again.client.getState()).toMatchObject({ stage: "in-room", playerId });
    expect(board.getState().view?.players[0]?.connected).toBe(true);
  });

  it("tras un corte breve se reidentifica y sigue en la sala", async () => {
    const { code, client: board } = await boardWithRoom();
    const phone = await joinedPhone(code);
    const playerId = phone.client.getState().playerId;
    const seen: string[] = [];
    phone.client.subscribe(() => seen.push(phone.client.getState().connection));

    (phone.transport as MemoryTransport).simulateBlip();
    await flush();
    expect(seen).toContain("reconnecting");
    expect(phone.client.getState()).toMatchObject({
      stage: "in-room",
      connection: "open",
      playerId,
    });
    expect(board.getState().view?.players).toHaveLength(1);
  });

  it("código inexistente termina la sesión con room_not_found", async () => {
    const phone = open({ kind: "player", code: "ZZZZ" });
    await flush();
    phone.client.join({ name: "Ana", color: 0 });
    await flush();
    expect(phone.client.getState()).toMatchObject({ stage: "ended", ended: "room_not_found" });
  });

  it("token vencido en una sala viva: vuelve al formulario", async () => {
    const { code } = await boardWithRoom();
    const store = createMemoryStore({ [storageKeys.player(code)]: "b".repeat(48) });
    const phone = open({ kind: "player", code }, store);
    await flush();
    expect(phone.client.getState().stage).toBe("entry");
    expect(store.get(storageKeys.player(code))).toBeNull();
  });

  it("sala llena: vuelve al formulario con el error", async () => {
    const { code } = await boardWithRoom();
    for (let i = 0; i < 8; i++) await joinedPhone(code, `J${i}`, i);
    const late = await joinedPhone(code, "Tarde", 0);
    expect(late.client.getState()).toMatchObject({ stage: "entry", error: { code: "room_full" } });
    expect(late.events.at(-1)).toMatchObject({ type: "error", error: { code: "room_full" } });
  });

  it("expulsión: termina la sesión y borra el token", async () => {
    const { code, client: board } = await boardWithRoom();
    const phone = await joinedPhone(code);
    board.kick(phone.client.getState().playerId!);
    await flush();
    expect(phone.client.getState()).toMatchObject({ stage: "ended", ended: "kicked" });
    expect(phone.store.get(storageKeys.player(code))).toBeNull();
    expect(phone.events.map((e) => e.type)).toContain("kicked");
  });

  it("salir: el servidor lo saca de la sala y no se reanuda", async () => {
    const { code, client: board } = await boardWithRoom();
    const phone = await joinedPhone(code);
    phone.client.leave();
    await flush();
    expect(phone.client.getState()).toMatchObject({ stage: "ended", ended: "left" });
    expect(board.getState().view?.players).toHaveLength(0);
    expect(phone.store.get(storageKeys.player(code))).toBeNull();
  });

  it("abrir la sesión en otro dispositivo cierra la anterior como replaced", async () => {
    const { code } = await boardWithRoom();
    const phone = await joinedPhone(code);
    const twin = open({ kind: "player", code }, phone.store);
    await flush();
    expect(twin.client.getState().stage).toBe("in-room");
    expect(phone.client.getState()).toMatchObject({ stage: "ended", ended: "replaced" });
    expect(phone.transport.status).toBe("closed");
  });

  it("sala cerrada por inactividad", async () => {
    const { code, client: board, store } = await boardWithRoom();
    const phone = await joinedPhone(code);
    await clock.advance(hub.gateway.options.roomIdleMs);
    hub.gateway.sweep();
    await flush();
    expect(board.getState()).toMatchObject({ stage: "ended", ended: "room_closed" });
    expect(phone.client.getState()).toMatchObject({ stage: "ended", ended: "room_closed" });
    expect(store.get(storageKeys.board)).toBeNull();
  });

  it("el anfitrión de respaldo (primer celular) cambia ajustes e inicia; el resto no", async () => {
    const { code, client: board } = await boardWithRoom();
    const host = await joinedPhone(code, "Ana", 0);
    const guest = await joinedPhone(code, "Beto", 1);

    guest.client.updateSettings({ mode: "lightning" });
    await flush();
    expect(guest.client.getState().error?.code).toBe("not_host");
    expect(guest.events.at(-1)).toMatchObject({ type: "error", error: { code: "not_host" } });

    host.client.updateSettings({ mode: "lightning" });
    await flush();
    expect(board.getState().view?.settings.mode).toBe("lightning");

    host.client.startGame();
    await flush();
    expect(board.getState().view?.phase).toBe("ROUND_INTRO");
  });

  it("si el anfitrión sale, el rol pasa al siguiente celular", async () => {
    const { code } = await boardWithRoom();
    const host = await joinedPhone(code, "Ana", 0);
    const guest = await joinedPhone(code, "Beto", 1);
    host.client.leave();
    await flush();
    expect(guest.client.getState().view?.hostId).toBe(guest.client.getState().playerId);
  });

  it("emite eventos de juego para las animaciones", async () => {
    const board = await boardWithRoom();
    await joinedPhone(board.code);
    expect(board.events.map((e) => e.type)).toContain("player.joined");
  });

  it("stop() y start() (remontaje) vuelven a la misma sala sin crear otra", async () => {
    const board = await boardWithRoom();
    board.client.stop();
    expect(board.client.getState().stage).toBe("connecting");
    board.client.start();
    await flush();
    expect(board.client.getState()).toMatchObject({ stage: "in-room", code: board.code });
    expect(hub.gateway.roomCount).toBe(1);
  });

  it("construir el cliente no abre conexiones", () => {
    const transport = hub.connect();
    new AuraFlowClient({ transport, store: createMemoryStore(), intent: { kind: "board" } });
    expect(transport.status).toBe("idle");
  });

  it("estima el desfase del reloj con ping/pong", async () => {
    const { client } = await boardWithRoom();
    // Mismo reloj de ambos lados: desfase 0 (o casi, por redondeo).
    expect(Math.abs(client.getState().clockOffsetMs)).toBeLessThanOrEqual(1);
    expect(client.serverNow()).toBeCloseTo(clock.now, -1);
  });
});
