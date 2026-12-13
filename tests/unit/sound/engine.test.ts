import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSoundEngine,
  DEFAULT_SOUND_VOLUME,
  RECIPES,
  SOUND_NAMES,
  SOUND_STORAGE_KEY,
  soundDuration,
  type SoundEngine,
} from "@/lib/sound";

/** Parámetro de audio de mentira: registra las rampas que le programan. */
function param(value = 0) {
  return {
    value,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
}

interface FakeNode {
  kind: "gain" | "oscillator" | "noise" | "filter";
  type?: string;
  gain?: ReturnType<typeof param>;
  frequency?: ReturnType<typeof param>;
  Q?: ReturnType<typeof param>;
  connect: ReturnType<typeof vi.fn>;
  start?: ReturnType<typeof vi.fn>;
  stop?: ReturnType<typeof vi.fn>;
}

/** AudioContext de mentira: guarda cada nodo que crea el motor. */
class FakeAudioContext {
  state: AudioContextState;
  currentTime = 0;
  sampleRate = 8000;
  destination = { kind: "destination" };
  nodes: FakeNode[] = [];
  resume = vi.fn(async () => {
    this.state = "running";
  });
  close = vi.fn(async () => {
    this.state = "closed";
  });

  constructor(state: AudioContextState = "running") {
    this.state = state;
  }

  private add(node: FakeNode): FakeNode {
    this.nodes.push(node);
    return node;
  }
  createGain() {
    return this.add({ kind: "gain", gain: param(1), connect: vi.fn() });
  }
  createOscillator() {
    return this.add({
      kind: "oscillator",
      type: "sine",
      frequency: param(440),
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    });
  }
  createBufferSource() {
    return this.add({ kind: "noise", connect: vi.fn(), start: vi.fn(), stop: vi.fn() });
  }
  createBiquadFilter() {
    return this.add({
      kind: "filter",
      type: "lowpass",
      frequency: param(350),
      Q: param(1),
      connect: vi.fn(),
    });
  }
  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  of(kind: FakeNode["kind"]) {
    return this.nodes.filter((node) => node.kind === kind);
  }
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

function setup(
  options: {
    state?: AudioContextState;
    stored?: string;
    gate?: (name: string) => number;
  } = {},
) {
  const context = new FakeAudioContext(options.state);
  const createContext = vi.fn(() => context as unknown as AudioContext);
  const storage = memoryStorage(options.stored ? { [SOUND_STORAGE_KEY]: options.stored } : {});
  const engine = createSoundEngine({ createContext, storage, gate: options.gate });
  return { context, createContext, storage, engine };
}

describe("recetas", () => {
  it("hay una receta por cada nombre de la API, con voces audibles y cortas", () => {
    expect([...SOUND_NAMES].sort()).toEqual(Object.keys(RECIPES).sort());
    expect(SOUND_NAMES).toEqual([
      "tick",
      "select",
      "back",
      "open",
      "close",
      "success",
      "error",
      "coin",
      "whoosh",
      "intro",
    ]);
    for (const name of SOUND_NAMES) {
      expect(RECIPES[name].length).toBeGreaterThan(0);
      for (const voice of RECIPES[name]) {
        expect(voice.gain).toBeGreaterThan(0);
        expect(voice.gain).toBeLessThanOrEqual(1);
        expect(voice.from).toBeGreaterThan(20);
        expect(voice.duration).toBeGreaterThan(0);
      }
    }
  });

  it("los sonidos de interacción son cortos; la firma de la intro, más larga", () => {
    expect(soundDuration("tick")).toBeLessThan(0.06);
    expect(soundDuration("select")).toBeLessThan(0.15);
    for (const name of SOUND_NAMES.filter((sound) => sound !== "intro")) {
      expect(soundDuration(name)).toBeLessThan(0.5);
    }
    expect(soundDuration("intro")).toBeGreaterThan(1);
    expect(soundDuration("intro")).toBeLessThan(2.4);
  });
});

describe("motor de sonidos", () => {
  let engine: SoundEngine;
  let context: FakeAudioContext;
  let createContext: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    ({ engine, context, createContext } = setup());
  });

  it("no crea el AudioContext ni suena hasta el primer gesto", () => {
    expect(engine.play("select")).toBe(false);
    expect(createContext).not.toHaveBeenCalled();
    expect(engine.unlocked).toBe(false);

    engine.unlock();
    expect(createContext).toHaveBeenCalledTimes(1);
    expect(engine.unlocked).toBe(true);
    expect(engine.play("select")).toBe(true);
  });

  it("un contexto suspendido se reanuda con el gesto y mientras tanto no suena", async () => {
    const suspended = setup({ state: "suspended" });
    suspended.engine.unlock();
    expect(suspended.context.resume).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(suspended.engine.play("tick")).toBe(true);

    const blocked = setup({ state: "suspended" });
    blocked.context.resume.mockImplementation(() => new Promise<void>(() => {}));
    blocked.engine.unlock();
    expect(blocked.engine.play("tick")).toBe(false);
  });

  it("arranca encendido a volumen bajo y el maestro va al destino", () => {
    engine.unlock();
    expect(engine.muted).toBe(false);
    expect(engine.volume).toBe(DEFAULT_SOUND_VOLUME);
    expect(DEFAULT_SOUND_VOLUME).toBeLessThanOrEqual(0.3);
    const master = context.of("gain")[0];
    expect(master?.gain?.value).toBe(DEFAULT_SOUND_VOLUME);
    expect(master?.connect).toHaveBeenCalledWith(context.destination);
  });

  it("cada voz es un oscilador o ruido con su envolvente, programado en el tiempo", () => {
    engine.unlock();
    context.currentTime = 2;
    expect(engine.play("select")).toBe(true);

    const oscillators = context.of("oscillator");
    expect(oscillators).toHaveLength(RECIPES.select.length);
    expect(oscillators.map((node) => node.type)).toEqual(RECIPES.select.map((v) => v.wave));
    const [first, second] = oscillators;
    expect(first?.frequency?.setValueAtTime).toHaveBeenCalledWith(660, 2);
    expect(first?.frequency?.exponentialRampToValueAtTime).toHaveBeenCalledWith(990, 2.08);
    expect(first?.start).toHaveBeenCalledWith(2);
    expect(second?.start).toHaveBeenCalledWith(2.025);

    // Envolventes: maestro + una por voz, de silencio a pico y de vuelta a silencio.
    const envelopes = context.of("gain").slice(1);
    expect(envelopes).toHaveLength(RECIPES.select.length);
    const envelope = envelopes[0]?.gain;
    expect(envelope?.setValueAtTime).toHaveBeenCalledWith(0.0001, 2);
    expect(envelope?.linearRampToValueAtTime.mock.calls[0]?.[0]).toBeCloseTo(0.42);
    expect(envelope?.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.0001, 2.08);
  });

  it("el ruido pasa por un filtro pasa-banda que barre", () => {
    engine.unlock();
    engine.play("whoosh");
    expect(context.of("noise")).toHaveLength(1);
    const filter = context.of("filter")[0];
    expect(filter?.type).toBe("bandpass");
    expect(filter?.frequency?.setValueAtTime).toHaveBeenCalledWith(320, 0);
    expect(filter?.frequency?.exponentialRampToValueAtTime).toHaveBeenCalledWith(3200, 0.36);
  });

  it("todos los nombres de la API suenan", () => {
    engine.unlock();
    for (const [index, name] of SOUND_NAMES.entries()) {
      context.currentTime = index;
      expect(engine.play(name), name).toBe(true);
    }
  });

  it("no repite el mismo sonido pegado (ticks al mantener una flecha)", () => {
    engine.unlock();
    context.currentTime = 1;
    expect(engine.play("tick")).toBe(true);
    context.currentTime = 1.02;
    expect(engine.play("tick")).toBe(false);
    expect(engine.play("select")).toBe(true);
    context.currentTime = 1.06;
    expect(engine.play("tick")).toBe(true);
  });

  it("silenciar se guarda en flow-aura:sound, avisa y calla", () => {
    const { engine: other, storage } = setup();
    const listener = vi.fn();
    const unsubscribe = other.subscribe(listener);
    other.unlock();

    other.setMuted(true);
    expect(storage.getItem(SOUND_STORAGE_KEY)).toBe("off");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(other.play("select")).toBe(false);

    other.setMuted(false);
    expect(storage.getItem(SOUND_STORAGE_KEY)).toBe("on");
    expect(other.play("select")).toBe(true);

    unsubscribe();
    other.setMuted(true);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("lee la preferencia guardada y sobrevive a un almacenamiento roto", () => {
    expect(setup({ stored: "off" }).engine.muted).toBe(true);
    expect(setup({ stored: "on" }).engine.muted).toBe(false);

    const broken = createSoundEngine({
      createContext: () => new FakeAudioContext() as unknown as AudioContext,
      storage: {
        getItem: () => {
          throw new Error("bloqueado");
        },
        setItem: () => {
          throw new Error("bloqueado");
        },
      },
    });
    expect(broken.muted).toBe(false);
    expect(() => broken.setMuted(true)).not.toThrow();
    expect(broken.muted).toBe(true);
  });

  it("el gate calla o atenúa (video sonando): solo pasan los ticks del player", () => {
    const gate = vi.fn((name: string) => (name === "tick" ? 0.5 : 0));
    const gated = setup({ gate });
    gated.engine.unlock();
    expect(gated.engine.play("success")).toBe(false);
    expect(gated.engine.play("tick")).toBe(true);
    const envelope = gated.context.of("gain")[1]?.gain;
    expect(envelope?.linearRampToValueAtTime.mock.calls[0]?.[0]).toBeCloseTo(0.11);
  });

  it("el volumen se acota y se aplica al maestro", () => {
    engine.unlock();
    engine.setVolume(3);
    expect(engine.volume).toBe(1);
    engine.setVolume(0.1);
    expect(context.of("gain")[0]?.gain?.value).toBe(0.1);
  });

  it("sin WebAudio no rompe: queda en silencio", () => {
    const failing = createSoundEngine({
      createContext: () => {
        throw new Error("Sin WebAudio");
      },
    });
    expect(() => failing.unlock()).not.toThrow();
    expect(failing.play("select")).toBe(false);
    expect(failing.unlocked).toBe(false);
  });

  it("dispose cierra el contexto y deja de sonar", () => {
    engine.unlock();
    engine.dispose();
    expect(context.close).toHaveBeenCalled();
    expect(engine.play("select")).toBe(false);
  });
});
