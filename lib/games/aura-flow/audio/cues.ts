/**
 * Sonidos de Aura Flow, sintetizados con Web Audio (sin samples): cada uno es una lista de
 * notas con su envolvente. Son originales y livianos, y se pueden testear como datos.
 *
 * Paleta: pentatónica de La (A4 = 440 Hz), timbres suaves (seno y triángulo) para que en
 * un living no moleste aunque suene seguido.
 */

export type CueName =
  "ink" | "tick" | "tickFinal" | "join" | "hint" | "near" | "correct" | "timeout" | "victory";

export interface Note {
  /** Frecuencia inicial en Hz. */
  freq: number;
  /** Frecuencia final (glissando); si falta, la nota es fija. */
  slideTo?: number;
  /** Inicio relativo al cue, en segundos. */
  at: number;
  duration: number;
  type: OscillatorType;
  /** Volumen pico de la nota (0 a 1, antes del volumen general). */
  gain: number;
}

export interface NoiseBurst {
  at: number;
  duration: number;
  gain: number;
  /** Frecuencia central del filtro pasabanda. */
  filterHz: number;
}

export interface CueSpec {
  notes: readonly Note[];
  noise?: NoiseBurst;
}

const A4 = 440;
/** Semitonos desde A4. */
const tone = (semitones: number) => A4 * 2 ** (semitones / 12);

const note = (
  semitones: number,
  at: number,
  duration: number,
  gain = 0.22,
  type: OscillatorType = "sine",
): Note => ({ freq: tone(semitones), at, duration, type, gain });

export const CUES: Record<CueName, CueSpec> = {
  // Roce de tinta: un soplo filtrado, casi imperceptible.
  ink: { notes: [], noise: { at: 0, duration: 0.12, gain: 0.05, filterHz: 2600 } },
  // Tictac de los últimos 10 segundos: madera suave.
  tick: { notes: [note(15, 0, 0.06, 0.12, "triangle")] },
  tickFinal: { notes: [note(19, 0, 0.09, 0.16, "triangle")] },
  // Orbe que aterriza en el lobby.
  join: {
    notes: [
      { freq: tone(7), slideTo: tone(12), at: 0, duration: 0.18, type: "sine", gain: 0.18 },
      note(19, 0.12, 0.3, 0.1),
    ],
  },
  // Pista: dos campanitas.
  hint: { notes: [note(14, 0, 0.18, 0.14), note(21, 0.09, 0.28, 0.12)] },
  // ¡Casi!: dos notas que no terminan de resolver.
  near: { notes: [note(7, 0, 0.12, 0.16, "triangle"), note(9, 0.1, 0.2, 0.14, "triangle")] },
  // Acierto: arpegio ascendente que abre.
  correct: {
    notes: [
      note(0, 0, 0.16, 0.2),
      note(4, 0.08, 0.16, 0.2),
      note(7, 0.16, 0.18, 0.2),
      note(12, 0.24, 0.5, 0.22),
      note(16, 0.24, 0.5, 0.08, "triangle"),
    ],
  },
  // Sin tiempo: glissando que se apaga.
  timeout: {
    notes: [
      { freq: tone(3), slideTo: tone(-9), at: 0, duration: 0.6, type: "triangle", gain: 0.16 },
    ],
  },
  // Fin de partida: fanfarria corta.
  victory: {
    notes: [
      note(0, 0, 0.2, 0.18),
      note(7, 0.14, 0.2, 0.18),
      note(12, 0.28, 0.2, 0.18),
      note(16, 0.42, 0.7, 0.2),
      note(19, 0.42, 0.7, 0.12, "triangle"),
      note(24, 0.6, 0.9, 0.08),
    ],
  },
};

/** Duración total del cue en segundos (incluye la cola de la envolvente). */
export function cueDuration(spec: CueSpec): number {
  const ends = spec.notes.map((n) => n.at + n.duration);
  if (spec.noise) ends.push(spec.noise.at + spec.noise.duration);
  return Math.max(0, ...ends);
}
