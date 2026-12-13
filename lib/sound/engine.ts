import { RECIPES, type SoundName, type Voice } from "./recipes";

/** localStorage: `off` silencia los sonidos de la interfaz; cualquier otra cosa, suenan. */
export const SOUND_STORAGE_KEY = "flow-aura:sound";

/** Volumen maestro por defecto: bajo, acompaña sin molestar. */
export const DEFAULT_SOUND_VOLUME = 0.22;

/** Separación mínima entre dos disparos del mismo sonido, en segundos. */
const MIN_GAP: Partial<Record<SoundName, number>> = { tick: 0.045 };
const DEFAULT_GAP = 0.03;
const SILENCE = 0.0001;

export interface SoundEngineOptions {
  /** Crea el AudioContext (se llama recién con el primer gesto, por la política de autoplay). */
  createContext: () => AudioContext;
  /** Dónde se guarda la preferencia (`localStorage`). */
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  /**
   * Multiplicador de ganancia por sonido en este momento: 0 lo calla. Lo usa la app para no
   * sonar encima del audio de un video (salvo los ticks del player).
   */
  gate?: (name: SoundName) => number;
  volume?: number;
}

export interface PlayOptions {
  /** Multiplicador de volumen de este disparo (0–2). */
  volume?: number;
}

export interface SoundEngine {
  /** Reproduce un sonido. Devuelve `false` si no sonó (silenciado, sin gesto todavía, etc.). */
  play(name: SoundName, options?: PlayOptions): boolean;
  /** Llamar desde un gesto del usuario: crea o reanuda el AudioContext. */
  unlock(): void;
  /** Ya hubo un gesto y el contexto está corriendo. */
  readonly unlocked: boolean;
  readonly muted: boolean;
  setMuted(muted: boolean): void;
  readonly volume: number;
  setVolume(volume: number): void;
  subscribe(listener: () => void): () => void;
  /** Cierra el contexto (tests, desmontaje). */
  dispose(): void;
}

function readMuted(storage: SoundEngineOptions["storage"]): boolean {
  try {
    return storage?.getItem(SOUND_STORAGE_KEY) === "off";
  } catch {
    return false;
  }
}

/** Ruido blanco de un segundo, determinista (misma textura en cada carga). */
function noiseBuffer(context: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(context.sampleRate));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x2f6e2b1;
  for (let i = 0; i < length; i += 1) {
    // xorshift32: alcanza y sobra para ruido.
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    data[i] = ((seed >>> 0) / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

/**
 * Motor de sonidos de la interfaz. Sintetiza cada sonido con osciladores y ruido filtrado
 * (WebAudio), sin archivos. Arranca encendido a volumen bajo, pero no crea el AudioContext
 * hasta el primer gesto: antes de eso `play` no hace nada.
 */
export function createSoundEngine(options: SoundEngineOptions): SoundEngine {
  const { createContext, storage = null, gate } = options;
  const listeners = new Set<() => void>();
  const lastPlayed = new Map<SoundName, number>();
  let muted = readMuted(storage);
  let volume = options.volume ?? DEFAULT_SOUND_VOLUME;
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let failed = false;

  const notify = () => listeners.forEach((listener) => listener());

  function ensureContext(): AudioContext | null {
    if (context || failed) return context;
    try {
      context = createContext();
      master = context.createGain();
      master.gain.value = volume;
      master.connect(context.destination);
    } catch {
      // Sin WebAudio (o bloqueado): la app sigue en silencio.
      failed = true;
      context = null;
      master = null;
    }
    return context;
  }

  function schedule(ctx: AudioContext, out: AudioNode, voice: Voice, start: number, level: number) {
    const t0 = start + (voice.at ?? 0);
    const end = t0 + voice.duration;
    const attack = Math.min(voice.attack ?? 0.004, voice.duration * 0.8);
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(SILENCE, t0);
    envelope.gain.linearRampToValueAtTime(Math.max(SILENCE, voice.gain * level), t0 + attack);
    envelope.gain.exponentialRampToValueAtTime(SILENCE, end);
    envelope.connect(out);

    if (voice.wave === "noise") {
      noise ??= noiseBuffer(ctx);
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = voice.q ?? 1;
      filter.frequency.setValueAtTime(voice.from, t0);
      if (voice.to) filter.frequency.exponentialRampToValueAtTime(voice.to, end);
      source.connect(filter);
      filter.connect(envelope);
      source.start(t0);
      source.stop(end + 0.02);
      return;
    }
    const oscillator = ctx.createOscillator();
    oscillator.type = voice.wave;
    oscillator.frequency.setValueAtTime(voice.from, t0);
    if (voice.to) oscillator.frequency.exponentialRampToValueAtTime(voice.to, end);
    oscillator.connect(envelope);
    oscillator.start(t0);
    oscillator.stop(end + 0.02);
  }

  return {
    play(name, playOptions) {
      if (muted || !context || !master || context.state !== "running") return false;
      const recipe = RECIPES[name];
      if (!recipe) return false;
      const level = (gate ? gate(name) : 1) * (playOptions?.volume ?? 1);
      if (!(level > 0)) return false;
      const now = context.currentTime;
      const last = lastPlayed.get(name);
      if (last !== undefined && now - last < (MIN_GAP[name] ?? DEFAULT_GAP)) return false;
      lastPlayed.set(name, now);
      try {
        for (const voice of recipe) schedule(context, master, voice, now, Math.min(level, 2));
      } catch {
        return false;
      }
      return true;
    },
    unlock() {
      const ctx = ensureContext();
      if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    },
    get unlocked() {
      return context?.state === "running";
    },
    get muted() {
      return muted;
    },
    setMuted(next) {
      if (next === muted) return;
      muted = next;
      try {
        storage?.setItem(SOUND_STORAGE_KEY, next ? "off" : "on");
      } catch {
        // Sin almacenamiento, la preferencia dura lo que dura la pestaña.
      }
      notify();
    },
    get volume() {
      return volume;
    },
    setVolume(next) {
      volume = Math.min(1, Math.max(0, next));
      if (master) master.gain.value = volume;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      void context?.close().catch(() => undefined);
      context = null;
      master = null;
      noise = null;
    },
  };
}
