import { describe, expect, it } from "vitest";

import { CUES, cueDuration, type CueName } from "@/lib/games/aura-flow/audio/cues";
import { AudioEngine } from "@/lib/games/aura-flow/audio/engine";
import { cueForEvent, tickCue, type Listener } from "@/lib/games/aura-flow/audio/routing";
import {
  DEFAULT_SOUND,
  readSoundSettings,
  SOUND_STORAGE_KEY,
  writeSoundSettings,
} from "@/lib/games/aura-flow/audio/settings";
import { createMemoryStore } from "@/lib/games/aura-flow/client/storage";

/** AudioContext mínimo: registra los nodos que se crean. */
function fakeAudioContext() {
  const created: string[] = [];
  const param = () => ({
    value: 0,
    setValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
    setTargetAtTime: () => {},
  });
  const node = (kind: string) => {
    created.push(kind);
    const self = {
      gain: param(),
      frequency: param(),
      Q: param(),
      type: "",
      buffer: null,
      onended: null,
      connect: () => self,
      disconnect: () => {},
      start: () => {},
      stop: () => {},
    };
    return self;
  };
  const ctx = {
    state: "suspended" as AudioContextState,
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    resume() {
      ctx.state = "running";
      return Promise.resolve();
    },
    close: () => Promise.resolve(),
    createGain: () => node("gain"),
    createOscillator: () => node("oscillator"),
    createBiquadFilter: () => node("filter"),
    createBufferSource: () => node("noise"),
    createBuffer: (_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    }),
  };
  return { ctx: ctx as unknown as AudioContext, created };
}

describe("cues de sonido", () => {
  it("son cortos y suaves (nada de sustos en el living)", () => {
    for (const [name, spec] of Object.entries(CUES)) {
      const duration = cueDuration(spec);
      expect(duration, name).toBeGreaterThan(0);
      expect(duration, name).toBeLessThan(2);
      for (const note of spec.notes) expect(note.gain, name).toBeLessThanOrEqual(0.25);
    }
  });
});

describe("AudioEngine", () => {
  it("no suena antes del primer gesto y suena después", async () => {
    const { ctx, created } = fakeAudioContext();
    const engine = new AudioEngine(() => ctx);
    expect(engine.play("correct")).toBe(false);
    engine.unlock();
    await Promise.resolve();
    expect(engine.unlocked).toBe(true);
    expect(engine.play("correct")).toBe(true);
    expect(created.filter((kind) => kind === "oscillator")).toHaveLength(CUES.correct.notes.length);
  });

  it("respeta el mute y espacia los cues repetitivos", async () => {
    const { ctx } = fakeAudioContext();
    const engine = new AudioEngine(() => ctx);
    engine.unlock();
    await Promise.resolve();
    expect(engine.play("ink", 1000)).toBe(true);
    expect(engine.play("ink", 1100)).toBe(false);
    expect(engine.play("ink", 1400)).toBe(true);
    engine.configure({ muted: true, volume: 0.7 });
    expect(engine.play("correct")).toBe(false);
    engine.configure({ muted: false, volume: 0 });
    expect(engine.play("correct")).toBe(false);
  });

  it("sin Web Audio es un no-op", () => {
    const engine = new AudioEngine(() => null);
    engine.unlock();
    expect(engine.play("victory")).toBe(false);
  });
});

describe("qué suena en cada pantalla", () => {
  const board: Listener = { kind: "board" };
  const ana: Listener = { kind: "player", playerId: "ana", drawerId: "beto" };
  const beto: Listener = { kind: "player", playerId: "beto", drawerId: "beto" };
  const caro: Listener = { kind: "player", playerId: "caro", drawerId: "beto" };
  const solved = { type: "guess.solved", playerId: "ana", word: "gato", points: 100 } as const;
  const near = { type: "guess.feed", playerId: "ana", text: "gata", near: true } as const;
  const timeout = {
    type: "round.ended",
    outcome: "unsolved",
    word: "gato",
    points: 0,
    drawerId: "beto",
    solvedBy: null,
  } as const;

  it("la TV es la banda sonora compartida", () => {
    const cues: (CueName | null)[] = [
      cueForEvent({ type: "player.joined", playerId: "ana" }, board),
      cueForEvent(near, board),
      cueForEvent(solved, board),
      cueForEvent({ type: "hint.revealed", mask: "g___", hintsLeft: 2 }, board),
      cueForEvent(timeout, board),
    ];
    expect(cues).toEqual(["join", "near", "correct", "hint", "timeout"]);
    expect(cueForEvent({ ...near, near: false }, board)).toBeNull();
  });

  it("el celular solo da feedback personal", () => {
    expect(cueForEvent(solved, ana)).toBe("correct");
    expect(cueForEvent(solved, beto)).toBe("correct");
    expect(cueForEvent(solved, caro)).toBeNull();
    expect(cueForEvent(near, ana)).toBe("near");
    expect(cueForEvent(near, caro)).toBeNull();
    expect(cueForEvent(timeout, beto)).toBe("timeout");
    expect(cueForEvent(timeout, ana)).toBeNull();
    expect(cueForEvent({ type: "player.joined", playerId: "x" }, ana)).toBeNull();
  });

  it("tictac en los últimos 10 segundos, distinto en el último", () => {
    expect(tickCue(12, 13)).toBeNull();
    expect(tickCue(10, 11)).toBe("tick");
    expect(tickCue(10, 10)).toBeNull();
    expect(tickCue(1, 2)).toBe("tickFinal");
    expect(tickCue(0, 1)).toBeNull();
    expect(tickCue(5, null)).toBeNull();
  });
});

describe("preferencias de sonido", () => {
  it("se guardan por dispositivo y toleran datos corruptos", () => {
    const store = createMemoryStore();
    expect(readSoundSettings(store)).toEqual(DEFAULT_SOUND);
    writeSoundSettings(store, { muted: true, volume: 0.3 });
    expect(readSoundSettings(store)).toEqual({ muted: true, volume: 0.3 });
    store.set(SOUND_STORAGE_KEY, JSON.stringify({ muted: "sí", volume: 7 }));
    expect(readSoundSettings(store)).toEqual({ muted: false, volume: 1 });
    store.set(SOUND_STORAGE_KEY, "{");
    expect(readSoundSettings(store)).toEqual(DEFAULT_SOUND);
  });
});
