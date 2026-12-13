/**
 * Sonido de los juegos con sensor, sintetizado con WebAudio (sin archivos).
 *
 * - `playSound(nombre)`: efectos cortos (aro, moneda, golpe, choque…). Los que la interfaz ya
 *   tiene (`tick`, `coin`, `success`) salen por `lib/sound`; el resto se sintetiza acá.
 * - `EngineSound`: motor y viento continuos, que siguen a la velocidad.
 * - `setMotionMuted()` calla todo (lo maneja `MotionStage`, con la tecla M o su botón).
 *
 * El audio arranca recién con un gesto de la persona (`unlockSound()`), como piden los
 * navegadores.
 */
import { isSoundMuted, playSound as playAppSound, type SoundName } from "@/lib/sound";

export type MotionSound =
  "ring" | "coin" | "hit" | "miss" | "crash" | "boost" | "tick" | "go" | "over" | "record";

let context: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === "undefined") return null;
  if (!context) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      context = new Ctor();
    } catch {
      return null;
    }
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(context.destination);
  }
  return { ctx: context, out: master! };
}

/** Llamar desde un click o una tecla: habilita el audio. */
export function unlockSound(): void {
  const a = audio();
  if (a && a.ctx.state === "suspended") void a.ctx.resume().catch(() => undefined);
}

export function setMotionMuted(value: boolean): void {
  muted = value;
  if (context && master) master.gain.setTargetAtTime(value ? 0 : 0.5, context.currentTime, 0.03);
}

export function isMotionMuted(): boolean {
  return muted;
}

function tone(
  a: { ctx: AudioContext; out: GainNode },
  type: OscillatorType,
  from: number,
  to: number,
  duration: number,
  gain: number,
  delay = 0,
): void {
  const t = a.ctx.currentTime + delay;
  const osc = a.ctx.createOscillator();
  const amp = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + duration);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(amp).connect(a.out);
  osc.start(t);
  osc.stop(t + duration + 0.03);
}

let noiseBuffer: AudioBuffer | null = null;
function noise(ctx: AudioContext): AudioBuffer {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    // Ruido determinista (un LCG): no hace falta azar de verdad.
    let state = 1234567;
    for (let i = 0; i < data.length; i++) {
      state = (state * 1664525 + 1013904223) >>> 0;
      data[i] = state / 2147483648 - 1;
    }
  }
  return noiseBuffer;
}

function burst(
  a: { ctx: AudioContext; out: GainNode },
  frequency: number,
  duration: number,
  gain: number,
): void {
  const t = a.ctx.currentTime;
  const source = a.ctx.createBufferSource();
  source.buffer = noise(a.ctx);
  const filter = a.ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(frequency, t);
  filter.frequency.exponentialRampToValueAtTime(80, t + duration);
  const amp = a.ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  source.connect(filter).connect(amp).connect(a.out);
  source.start(t);
  source.stop(t + duration + 0.03);
}

/** Los que ya tiene la interfaz (`lib/sound`): suenan con su motor, igual que en el resto de la app. */
const SHARED: Partial<Record<MotionSound, SoundName>> = {
  tick: "tick",
  coin: "coin",
  record: "success",
};

/** Un efecto corto. Sin audio disponible o en silencio (del juego o de la app) no hace nada. */
export function playSound(name: MotionSound): void {
  if (muted || isSoundMuted()) return;
  const shared = SHARED[name];
  if (shared && playAppSound(shared)) return;
  const a = audio();
  if (!a || a.ctx.state !== "running") return;
  switch (name) {
    case "ring":
      tone(a, "sine", 660, 990, 0.22, 0.22);
      tone(a, "triangle", 990, 1320, 0.26, 0.12, 0.05);
      break;
    case "coin":
      tone(a, "square", 988, 988, 0.07, 0.1);
      tone(a, "square", 1319, 1319, 0.3, 0.1, 0.07);
      break;
    case "hit":
      tone(a, "triangle", 320, 120, 0.14, 0.28);
      burst(a, 2400, 0.1, 0.18);
      break;
    case "miss":
      tone(a, "sine", 300, 170, 0.22, 0.14);
      break;
    case "crash":
      burst(a, 3200, 0.55, 0.5);
      tone(a, "sawtooth", 140, 40, 0.5, 0.3);
      break;
    case "boost":
      tone(a, "sawtooth", 180, 720, 0.5, 0.12);
      burst(a, 5000, 0.4, 0.12);
      break;
    case "tick":
      tone(a, "sine", 520, 520, 0.12, 0.2);
      break;
    case "go":
      tone(a, "sine", 780, 1040, 0.4, 0.24);
      break;
    case "over":
      tone(a, "triangle", 440, 330, 0.3, 0.2);
      tone(a, "triangle", 330, 196, 0.6, 0.2, 0.28);
      break;
    case "record":
      [523, 659, 784, 1047].forEach((frequency, i) =>
        tone(a, "triangle", frequency, frequency, 0.26, 0.16, i * 0.1),
      );
      break;
  }
}

/**
 * Motor + viento continuos. `set(revs, wind)` con valores 0–1 en cada cuadro (barato: solo
 * mueve parámetros). `stop()` al pausar o salir.
 */
export class EngineSound {
  private nodes: {
    osc: OscillatorNode;
    sub: OscillatorNode;
    engine: GainNode;
    wind: GainNode;
    filter: BiquadFilterNode;
    source: AudioBufferSourceNode;
  } | null = null;

  constructor(private readonly kind: "prop" | "car" = "car") {}

  start(): void {
    if (this.nodes) return;
    const a = audio();
    if (!a) return;
    const { ctx, out } = a;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = "sawtooth";
    sub.type = this.kind === "prop" ? "triangle" : "square";
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = this.kind === "prop" ? 520 : 760;
    const engine = ctx.createGain();
    engine.gain.value = 0;
    osc.connect(tone);
    sub.connect(tone);
    tone.connect(engine).connect(out);
    const source = ctx.createBufferSource();
    source.buffer = noise(ctx);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.6;
    filter.frequency.value = 500;
    const wind = ctx.createGain();
    wind.gain.value = 0;
    source.connect(filter).connect(wind).connect(out);
    osc.start();
    sub.start();
    source.start();
    this.nodes = { osc, sub, engine, wind, filter, source };
  }

  set(revs: number, wind: number): void {
    const nodes = this.nodes;
    if (!nodes || !context) return;
    const t = context.currentTime;
    const base = this.kind === "prop" ? 58 + revs * 46 : 48 + revs * 150;
    nodes.osc.frequency.setTargetAtTime(base, t, 0.08);
    nodes.sub.frequency.setTargetAtTime(base * (this.kind === "prop" ? 0.5 : 1.5), t, 0.08);
    nodes.engine.gain.setTargetAtTime(0.045 + revs * 0.05, t, 0.1);
    nodes.filter.frequency.setTargetAtTime(350 + wind * 1500, t, 0.1);
    nodes.wind.gain.setTargetAtTime(wind * 0.16, t, 0.1);
  }

  stop(): void {
    const nodes = this.nodes;
    if (!nodes) return;
    this.nodes = null;
    try {
      nodes.osc.stop();
      nodes.sub.stop();
      nodes.source.stop();
    } catch {
      // Ya estaban detenidos.
    }
    nodes.engine.disconnect();
    nodes.wind.disconnect();
  }
}
