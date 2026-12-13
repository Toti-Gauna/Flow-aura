import {
  degreeNote,
  patternDegree,
  sectionAt,
  STEPS_PER_BAR,
  STEPS_PER_SECTION,
  stepSeconds,
  type RitmoTrack,
} from "@/lib/games/ritmo/tracks";

import {
  audioRunning,
  gameAudio,
  midiHz,
  playNoise,
  playTone,
  type GameAudio,
} from "../sable/kit/audio";

/** Cuánto se agenda por adelantado en el reloj de audio (s). */
const LOOKAHEAD = 0.14;

/**
 * Secuenciador de pasos sobre WebAudio. `tick(playing)` se llama en cada cuadro: avanza la
 * posición del tema con el reloj de audio (`AudioContext.currentTime`; sin audio, con
 * `performance.now()`) y agenda en ese mismo reloj los pasos que vienen. Nada usa
 * `setTimeout`: lo que se ve y lo que suena salen de la misma posición.
 */
export class Sequencer {
  /** Segundos del tema. */
  position = 0;
  private readonly step: number;
  private nextStep = 0;
  private lastClock = -1;
  private usingAudio = false;

  constructor(private readonly track: RitmoTrack) {
    this.step = stepSeconds(track);
  }

  restart(): void {
    this.position = 0;
    this.nextStep = 0;
    this.lastClock = -1;
  }

  /** Posición dentro del pulso (0 a 1), para el metrónomo visual. */
  beatPhase(): number {
    const beat = this.position / (this.step * 4);
    return beat - Math.floor(beat);
  }

  tick(playing: boolean): void {
    const audio = gameAudio();
    const useAudio = audio !== null && audioRunning();
    const clock = useAudio ? audio.ctx.currentTime : performance.now() / 1000;
    if (!playing || this.lastClock < 0 || useAudio !== this.usingAudio) {
      // En pausa (o al cambiar de reloj) el tema no avanza.
      this.lastClock = playing ? clock : -1;
      this.usingAudio = useAudio;
      return;
    }
    this.position += Math.min(0.25, Math.max(0, clock - this.lastClock));
    this.lastClock = clock;
    if (!useAudio) {
      this.nextStep = Math.max(this.nextStep, Math.ceil(this.position / this.step));
      return;
    }
    while (this.nextStep * this.step < this.position + LOOKAHEAD) {
      const at = this.nextStep * this.step;
      if (at >= this.position - 0.02) this.play(audio, this.nextStep, clock + (at - this.position));
      this.nextStep++;
    }
  }

  private play(a: GameAudio, index: number, when: number): void {
    const track = this.track;
    const section = sectionAt(track, index);
    if (!section) return;
    const inBar = index % STEPS_PER_BAR;
    const inSection = index % STEPS_PER_SECTION;
    const t = when + (index % 2 === 1 ? track.swing * this.step : 0);

    if (section.kick[inBar] !== ".") {
      playTone(a, "sine", 150, t, 0.2, 0.75, 42);
      playNoise(a, "lowpass", 900, t, 0.03, 0.18);
    }
    if (section.snare[inBar] !== ".") {
      playNoise(a, "bandpass", 1900, t, 0.15, 0.4);
      playTone(a, "triangle", 210, t, 0.09, 0.16, 140);
    }
    const hat = section.hat[inBar];
    if (hat !== ".")
      playNoise(a, "highpass", 7500, t, hat === "X" ? 0.09 : 0.04, hat === "X" ? 0.16 : 0.1);

    const chord = section.chords[inSection < STEPS_PER_BAR ? 0 : 1];
    const bass = patternDegree(section.bass[inSection]);
    if (bass >= 0) {
      const hz = midiHz(degreeNote(track, chord + bass) - 24);
      playTone(a, track.bassWave, hz, t, this.step * 1.8, track.bassWave === "sine" ? 0.5 : 0.2);
      if (track.bassWave !== "sine") playTone(a, "sine", hz, t, this.step * 1.8, 0.32);
    }
    const lead = patternDegree(section.lead[inSection]);
    if (lead >= 0) {
      const hz = midiHz(degreeNote(track, lead));
      const level = track.leadWave === "triangle" ? 0.26 : 0.1;
      playTone(a, track.leadWave, hz, t, this.step * 3.2, level);
      playTone(a, "sine", hz * 2.005, t, this.step * 2.2, level * 0.35);
      // Un eco corto, tres pasos después.
      playTone(a, track.leadWave, hz, t + this.step * 3, this.step * 2, level * 0.28);
    }
  }
}

/** Chispa al acertar: la quinta de la tónica, bien arriba. */
export function hitSpark(track: RitmoTrack, perfect: boolean): void {
  const a = gameAudio();
  if (!a || !audioRunning()) return;
  const hz = midiHz(track.root + 24 + (perfect ? 7 : 0));
  playTone(a, "sine", hz, a.ctx.currentTime, 0.12, perfect ? 0.1 : 0.06);
}
