/**
 * Audio propio de los juegos 2D (música de Ritmo, notas de Globos): un `AudioContext`
 * aparte del de `components/games/motion/sound.ts`, que no expone el suyo. Respeta el
 * silencio de la carcasa con `setGameAudioMuted(game.muted)`.
 */
let context: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let noiseBuffer: AudioBuffer | null = null;

const LEVEL = 0.55;

export interface GameAudio {
  ctx: AudioContext;
  out: AudioNode;
}

/** El contexto (se crea la primera vez, después de un gesto de la persona). */
export function gameAudio(): GameAudio | null {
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
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    master = context.createGain();
    master.gain.value = muted ? 0 : LEVEL;
    master.connect(limiter).connect(context.destination);
  }
  if (context.state === "suspended") void context.resume().catch(() => undefined);
  return { ctx: context, out: master! };
}

/** `true` si el reloj de audio está corriendo (sirve para sincronizar con él). */
export function audioRunning(): boolean {
  return context !== null && context.state === "running";
}

export function setGameAudioMuted(value: boolean): void {
  muted = value;
  if (context && master) {
    master.gain.setTargetAtTime(value ? 0 : LEVEL, context.currentTime, 0.03);
  }
}

export function audioNoise(ctx: AudioContext): AudioBuffer {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let state = 987654321;
    for (let i = 0; i < data.length; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      data[i] = state / 2147483648 - 1;
    }
  }
  return noiseBuffer;
}

/** Nota corta con ataque rápido y cola exponencial. `when` en el reloj del contexto. */
export function playTone(
  a: GameAudio,
  type: OscillatorType,
  frequency: number,
  when: number,
  duration: number,
  gain: number,
  slideTo?: number,
): void {
  const t = Math.max(when, a.ctx.currentTime);
  const osc = a.ctx.createOscillator();
  const amp = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + duration);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(amp).connect(a.out);
  osc.start(t);
  osc.stop(t + duration + 0.03);
}

/** Golpe de ruido filtrado (platillo, redoblante, estallido). */
export function playNoise(
  a: GameAudio,
  filter: BiquadFilterType,
  frequency: number,
  when: number,
  duration: number,
  gain: number,
): void {
  const t = Math.max(when, a.ctx.currentTime);
  const source = a.ctx.createBufferSource();
  source.buffer = audioNoise(a.ctx);
  const biquad = a.ctx.createBiquadFilter();
  biquad.type = filter;
  biquad.frequency.value = frequency;
  const amp = a.ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  source.connect(biquad).connect(amp).connect(a.out);
  source.start(t, (t * 0.37) % 0.5);
  source.stop(t + duration + 0.03);
}

/** Frecuencia de una nota MIDI. */
export const midiHz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);
