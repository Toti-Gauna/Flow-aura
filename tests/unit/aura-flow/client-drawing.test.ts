import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AuraFlowClient, type Intent } from "@/lib/games/aura-flow/client/session";
import { createMemoryStore, type KeyValueStore } from "@/lib/games/aura-flow/client/storage";
import { DEFAULT_TIMINGS } from "@/lib/games/aura-flow/constants";
import {
  createMemoryHub,
  type MemoryHub,
  type MemoryTransport,
} from "@/lib/games/aura-flow/realtime/memory-transport";
import { StrokeRecorder } from "@/lib/games/aura-flow/stroke/recorder";

import { flush, ManualClock } from "./helpers";

/**
 * Dibujo de punta a punta sobre el servidor en memoria: el DrawPad (grabador + modelo local)
 * de quien dibuja, y los tableros de la TV y de quien adivina.
 */

let clock: ManualClock;
let hub: MemoryHub;
const clients: AuraFlowClient[] = [];

beforeEach(() => {
  clock = new ManualClock();
  hub = createMemoryHub({
    now: () => clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    newSeed: () => 5,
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
  clients.push(client);
  return { client, transport, store };
}

/** TV + 2 celulares, partida empezada y en DRAWING. */
async function drawingRound() {
  const tv = open({ kind: "board" });
  await flush();
  const code = tv.client.getState().code!;
  const phones = [];
  for (const name of ["Ana", "Beto"]) {
    const phone = open({ kind: "player", code });
    await flush();
    phone.client.join({ name, color: 0 });
    await flush();
    phones.push(phone);
  }
  tv.client.startGame();
  await flush();
  await clock.advance(DEFAULT_TIMINGS.roundIntroMs);
  const drawerId = tv.client.getState().view!.round!.drawerId;
  const drawer = phones.find((p) => p.client.getState().playerId === drawerId)!;
  const guesser = phones.find((p) => p !== drawer)!;
  drawer.client.send({ type: "word.choose", index: 0 });
  await flush();
  expect(tv.client.getState().view!.phase).toBe("DRAWING");
  expect(drawer.client.getState().view!.role).toBe("drawer");

  let id = 0;
  const recorder = new StrokeRecorder({
    send: (message) => drawer.client.send(message),
    newStrokeId: () => `t${++id}`,
  });
  /** Lo mismo que hace el DrawPad: pintar local y grabar para la red. */
  const draw = (points: number[]) => {
    const [x, y, ...rest] = points;
    const meta = { tool: "pen", color: 2, size: 2 } as const;
    const begun = recorder.begin(meta.tool, meta.color, meta.size, x!, y!);
    drawer.client.board.addLocalPoints(begun.strokeId, meta, begun.points);
    drawer.client.board.addLocalPoints(begun.strokeId, meta, recorder.move(rest));
    recorder.flush();
    drawer.client.board.endLocal(recorder.end()!);
  };
  return { tv, drawer, guesser, recorder, draw, code };
}

const line = (from: number, n: number) =>
  Array.from({ length: n }, (_, i) => [1000 + (from + i) * 400, 5000]).flat();

describe("dibujo de punta a punta", () => {
  it("el trazo de quien dibuja llega idéntico a la TV y a quien adivina", async () => {
    const { tv, drawer, guesser, draw } = await drawingRound();
    draw(line(0, 6));
    draw(line(10, 3));
    await flush();
    const local = drawer.client.board.strokes.map((s) => s.points);
    expect(local).toHaveLength(2);
    expect(tv.client.board.strokes.map((s) => s.points)).toEqual(local);
    expect(guesser.client.board.strokes.map((s) => s.points)).toEqual(local);
    expect(tv.client.board.strokes.every((s) => s.ended)).toBe(true);
  });

  it("deshacer y limpiar: local al instante, el resto por checkpoint", async () => {
    const { tv, drawer, recorder, draw } = await drawingRound();
    draw(line(0, 4));
    draw(line(10, 4));
    await flush();
    drawer.client.board.undoLocal();
    recorder.undo();
    expect(drawer.client.board.strokes).toHaveLength(1);
    await flush();
    expect(tv.client.board.strokes).toHaveLength(1);
    expect(drawer.client.board.strokes).toHaveLength(1);

    drawer.client.board.clearLocal();
    recorder.clear();
    await flush();
    expect(tv.client.board.strokes).toHaveLength(0);
  });

  it("la TV que se reconecta recupera el dibujo con el checkpoint", async () => {
    const { tv, draw } = await drawingRound();
    draw(line(0, 5));
    await flush();
    (tv.transport as MemoryTransport).simulateBlip();
    await flush();
    expect(tv.client.getState().stage).toBe("in-room");
    expect(tv.client.board.strokes).toHaveLength(1);
    expect(tv.client.board.strokes[0]!.points).toHaveLength(10);
  });

  it("quien dibuja no pierde trazos si se corta la conexión a mitad", async () => {
    const { tv, drawer, recorder, draw } = await drawingRound();
    (drawer.transport as MemoryTransport).simulateBlip();
    draw(line(0, 4));
    expect(recorder.hasPending).toBe(true);
    await flush();
    recorder.flush();
    await flush();
    expect(recorder.hasPending).toBe(false);
    expect(tv.client.board.strokes[0]!.points).toEqual(drawer.client.board.strokes[0]!.points);
  });

  it("pasar la palabra limpia todos los tableros, también el de quien dibuja", async () => {
    const { tv, drawer, draw } = await drawingRound();
    draw(line(0, 4));
    await flush();
    drawer.client.send({ type: "word.pass" });
    await flush();
    expect(drawer.client.board.strokes).toHaveLength(0);
    expect(tv.client.board.strokes).toHaveLength(0);
  });

  it("quien adivina no puede dibujar", async () => {
    const { tv, guesser } = await drawingRound();
    guesser.client.send({
      type: "stroke.chunk",
      chunk: { strokeId: "x", seq: 0, tool: "pen", color: 0, size: 1, points: [1, 1] },
    });
    await flush();
    expect(guesser.client.getState().error?.code).toBe("not_drawer");
    expect(tv.client.board.strokes).toHaveLength(0);
  });
});
