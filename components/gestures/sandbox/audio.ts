import { frequency } from "@/lib/gestures/sandbox";

/**
 * El sonido del sandbox (Web Audio): dos voces de theremin (una por mano) y el "pop" de las
 * burbujas. Se crea recién cuando la persona activa el sonido (los navegadores lo piden).
 */
export class SandboxAudio {
  private readonly ctx: AudioContext;
  private readonly master: GainNode;
  private readonly voices: {
    osc: OscillatorNode;
    sub: OscillatorNode;
    gain: GainNode;
    filter: BiquadFilterNode;
  }[];

  constructor() {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.voices = [0, 1].map(() => {
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      sub.type = "sine";
      filter.type = "lowpass";
      filter.frequency.value = 1800;
      gain.gain.value = 0;
      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start();
      sub.start();
      return { osc, sub, gain, filter };
    });
  }

  resume(): Promise<void> {
    return this.ctx.resume();
  }

  /** Una voz: nota (semitonos desde La 3), volumen 0–1 y brillo 0–1 (de la posición). */
  voice(index: number, note: number, gain: number, brightness: number): void {
    const voice = this.voices[index];
    if (!voice) return;
    const now = this.ctx.currentTime;
    const hz = frequency(note);
    voice.osc.frequency.setTargetAtTime(hz, now, 0.04);
    voice.sub.frequency.setTargetAtTime(hz / 2, now, 0.04);
    voice.filter.frequency.setTargetAtTime(500 + brightness * 3500, now, 0.08);
    voice.gain.gain.setTargetAtTime(gain * 0.22, now, 0.06);
  }

  silence(): void {
    this.voices.forEach((_, i) => this.voice(i, 0, 0, 0));
  }

  /** El pop de una burbuja: más grave cuanto más grande. */
  pop(radius: number): void {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1400 - radius * 12, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.12);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  close(): void {
    void this.ctx.close();
  }
}
