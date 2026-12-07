import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AuraFlowClient, type Intent } from "@/lib/games/aura-flow/client/session";
import { createMemoryStore } from "@/lib/games/aura-flow/client/storage";
import { DEFAULT_TIMINGS } from "@/lib/games/aura-flow/constants";
import { createMemoryHub, type MemoryHub } from "@/lib/games/aura-flow/realtime/memory-transport";
import type { Word } from "@/lib/games/aura-flow/words";

import { flush, ManualClock } from "./helpers";

/** Ronda de adivinanza por el servidor en memoria: intentos, sinónimos, filtro y anti-spam. */

const WORDS: Word[] = [
  { id: "w1", text: "colectivo", category: "transporte", difficulty: 1, synonyms: ["bondi"] },
  { id: "w2", text: "auto", category: "transporte", difficulty: 2, synonyms: ["coche"] },
  { id: "w3", text: "torta", category: "comida", difficulty: 3, synonyms: ["pastel"] },
];
const SYNONYM: Record<string, string> = { colectivo: "bondi", auto: "coche", torta: "pastel" };

let clock: ManualClock;
let hub: MemoryHub;
const clients: AuraFlowClient[] = [];

beforeEach(() => {
  clock = new ManualClock();
  hub = createMemoryHub({
    now: () => clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    newSeed: () => 11,
    words: WORDS,
  });
});

afterEach(() => {
  for (const client of clients.splice(0)) client.dispose();
  hub.dispose();
});

function open(intent: Intent, transport = hub.connect()) {
  const client = new AuraFlowClient({
    transport,
    store: createMemoryStore(),
    intent,
    now: () => clock.now,
  });
  client.start();
  clients.push(client);
  return client;
}

async function drawing() {
  const tv = open({ kind: "board" });
  await flush();
  const code = tv.getState().code!;
  const phones: AuraFlowClient[] = [];
  for (const name of ["Ana", "Beto", "Caro"]) {
    const phone = open({ kind: "player", code });
    await flush();
    phone.join({ name, color: 1 });
    await flush();
    phones.push(phone);
  }
  tv.startGame();
  await flush();
  await clock.advance(DEFAULT_TIMINGS.roundIntroMs);
  const drawerId = tv.getState().view!.round!.drawerId;
  const drawer = phones.find((p) => p.getState().playerId === drawerId)!;
  const [guesser, other] = phones.filter((p) => p !== drawer) as [AuraFlowClient, AuraFlowClient];
  expect(drawer.getState().view!.round!.options).toHaveLength(3);
  drawer.send({ type: "word.choose", index: 1 });
  await flush();
  const word = drawer.getState().view!.round!.word!;
  return { tv, drawer, guesser, other, word };
}

describe("ronda de adivinanza", () => {
  it("las opciones no revelan los sinónimos y quien adivina no ve la palabra", async () => {
    const { drawer, guesser } = await drawing();
    expect(guesser.getState().view!.round!.word).toBeNull();
    expect(guesser.getState().view!.round!.mask).toMatch(/^_+$/);
    expect(JSON.stringify(drawer.getState().view)).not.toContain("synonyms");
  });

  it("los intentos llegan al feed de la TV y de todos, con '¡Casi!'", async () => {
    const { tv, guesser, other, word } = await drawing();
    guesser.send({ type: "guess", text: "dinosaurio" });
    await flush();
    other.send({ type: "guess", text: `${word.slice(0, -1)}x` });
    await flush();
    const feed = tv.getState().feed;
    expect(feed.map((entry) => entry.kind)).toEqual(["guess", "guess"]);
    expect(feed[1]).toMatchObject({ kind: "guess", near: true });
    expect(guesser.getState().feed).toHaveLength(2);
  });

  it("un sinónimo resuelve la ronda para todo el equipo", async () => {
    const { tv, guesser, word } = await drawing();
    guesser.send({ type: "guess", text: `el ${SYNONYM[word]}` });
    await flush();
    const view = tv.getState().view!;
    expect(view.phase).toBe("REVEAL");
    expect(view.round!.outcome).toBe("solved");
    expect(view.round!.word).toBe(word);
    expect(tv.getState().feed.at(-1)).toMatchObject({ kind: "solved" });
    // El intento correcto nunca aparece como texto en el feed.
    expect(tv.getState().feed.some((e) => e.kind === "guess")).toBe(false);
  });

  it("los insultos no se muestran y quien los mandó recibe un aviso neutro", async () => {
    const { tv, guesser } = await drawing();
    guesser.send({ type: "guess", text: "boludo" });
    await flush();
    expect(guesser.getState().error?.code).toBe("guess_blocked");
    expect(tv.getState().feed).toHaveLength(0);
  });

  it("hasta 3 intentos por segundo por jugador", async () => {
    const { tv, guesser } = await drawing();
    for (const text of ["uno", "dos", "tres", "cuatro"]) guesser.send({ type: "guess", text });
    await flush();
    expect(guesser.getState().error?.code).toBe("rate_limited");
    expect(tv.getState().feed).toHaveLength(3);
    await clock.advance(1000);
    guesser.send({ type: "guess", text: "cinco" });
    await flush();
    expect(tv.getState().feed).toHaveLength(4);
  });

  it("pista, pase y reporte quedan en el feed; la ronda siguiente empieza vacía", async () => {
    const { tv, drawer, guesser, other } = await drawing();
    guesser.send({ type: "hint.use" });
    await flush();
    drawer.send({ type: "word.pass" });
    await flush();
    guesser.send({ type: "cheat.report" });
    await flush();
    expect(tv.getState().feed.map((e) => e.kind)).toEqual(["hint", "passed", "cheat"]);
    other.send({ type: "cheat.report" });
    await flush();
    expect(tv.getState().view!.round!.outcome).toBe("voided");
    await clock.advance(DEFAULT_TIMINGS.revealMs);
    expect(tv.getState().view!.round!.index).toBe(1);
    expect(tv.getState().feed).toHaveLength(0);
  });
});

describe("resultados en el cliente", () => {
  it("pide cada dibujo una sola vez, vota y los olvida al revanchar", async () => {
    const tv = open({ kind: "board" });
    await flush();
    const code = tv.getState().code!;
    const sent: string[] = [];
    const spy = hub.connect();
    const send = spy.send.bind(spy);
    spy.send = (message) => {
      sent.push(message.type);
      return send(message);
    };
    const phones: AuraFlowClient[] = [];
    for (const name of ["Ana", "Beto"]) {
      const phone = open({ kind: "player", code }, phones.length === 0 ? spy : undefined);
      await flush();
      phone.join({ name, color: 1 });
      await flush();
      phones.push(phone);
    }
    tv.updateSettings({ rounds: 2 });
    tv.startGame();
    await flush();
    for (let i = 0; i < 2; i++) {
      await clock.advance(DEFAULT_TIMINGS.roundIntroMs);
      const drawerId = tv.getState().view!.round!.drawerId;
      const drawer = phones.find((p) => p.getState().playerId === drawerId)!;
      drawer.send({ type: "word.choose", index: 0 });
      await flush();
      await clock.advance(120_000);
      await clock.advance(DEFAULT_TIMINGS.revealMs);
    }
    const phone = phones[0]!;
    expect(phone.getState().view!.phase).toBe("RESULTS");
    phone.requestDrawing(0);
    phone.requestDrawing(0);
    expect(phone.vote(1)).toBe(true);
    await flush();
    expect(sent.filter((type) => type === "drawing.get")).toHaveLength(1);
    expect(phone.getState().drawings[0]).toEqual([]);
    expect(phone.getState().view!.yourVote).toBe(1);

    tv.startGame();
    await flush();
    expect(phone.getState().drawings).toEqual({});
  });
});
