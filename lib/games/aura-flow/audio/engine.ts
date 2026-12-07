import { CUES, type CueName, type CueSpec } from "./cues";
import { DEFAULT_SOUND, type SoundSettings } from "./settings";

/**
 * Reproductor de cues con Web Audio. El `AudioContext` se crea recién con el primer gesto
 * (los navegadores bloquean el audio antes) y cada cue arma sus osciladores y se desarma
 * solo. Si el navegador no tiene Web Audio, todo es un no-op.
 */

type AudioContextFactory = () => AudioContext | null;

const defaultFactory: AudioContextFactory = () => {
  const Ctor =
    typeof window === "undefined"
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  return Ctor ? new Ctor() : null;
};

/** Cues que se repiten seguido: se ignoran si llegan antes de este intervalo (ms). */
const MIN_GAP_MS: Partial<Record<CueName, number>> = { ink: 350, near: 250 };

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private settings: SoundSettings = DEFAULT_SOUND;
  private readonly lastPlayed = new Map<CueName, number>();

  constructor(private readonly factory: AudioContextFactory = defaultFactory) {}

  get unlocked(): boolean {
    return this.ctx?.state === "running";
  }

  configure(settings: SoundSettings): void {
    this.settings = settings;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.effectiveGain(), this.ctx.currentTime, 0.02);
    }
  }

  /** Llamar desde un gesto (tap, tecla del control remoto). */
  unlock(): void {
    if (!this.ctx) {
      try {
        this.ctx = this.factory();
      } catch {
        this.ctx = null;
      }
      if (!this.ctx) return;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.effectiveGain();
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
  }

  play(name: CueName, at: number = Date.now()): boolean {
    if (this.settings.muted || this.settings.volume === 0) return false;
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || ctx.state !== "running") return false;
    const gap = MIN_GAP_MS[name];
    const last = this.lastPlayed.get(name);
    if (gap !== undefined && last !== undefined && at - last < gap) return false;
    this.lastPlayed.set(name, at);
    this.schedule(ctx, master, CUES[name]);
    return true;
  }

  dispose(): void {
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.master = null;
  }

  private effectiveGain(): number {
    return this.settings.muted ? 0 : this.settings.volume;
  }

  private schedule(ctx: AudioContext, master: GainNode, spec: CueSpec): void {
    const start = ctx.currentTime + 0.01;
    for (const note of spec.notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = start + note.at;
      const t1 = t0 + note.duration;
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, t0);
      if (note.slideTo) osc.frequency.exponentialRampToValueAtTime(note.slideTo, t1);
      // Ataque corto y caída exponencial: sin clics.
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(note.gain, t0 + Math.min(0.015, note.duration / 4));
      gain.gain.exponentialRampToValueAtTime(0.0001, t1);
      osc.connect(gain).connect(master);
      osc.start(t0);
      osc.stop(t1 + 0.02);
      osc.onended = () => gain.disconnect();
    }
    if (spec.noise) {
      const burst = spec.noise;
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = burst.filterHz;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      const t0 = start + burst.at;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(burst.gain, t0 + burst.duration * 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + burst.duration);
      source.connect(filter).connect(gain).connect(master);
      source.start(t0);
      source.stop(t0 + burst.duration + 0.02);
      source.onended = () => gain.disconnect();
    }
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noise) return this.noise;
    const length = Math.ceil(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buffer;
    return buffer;
  }
}
