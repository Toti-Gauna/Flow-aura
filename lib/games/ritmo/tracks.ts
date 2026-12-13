/**
 * Ritmo: los tres temas, escritos como patrones de un secuenciador de pasos (semicorcheas).
 * Son originales y chiquitos: una escala, una vuelta de acordes y secciones de dos compases
 * con bombo, redoblante, platillo, bajo y melodía. El sonido se sintetiza en el navegador
 * (`components/games/ritmo/synth.ts`) y las notas del juego salen de la melodía
 * (`buildChart` en `ritmo.ts`), así que siempre caen con la música.
 *
 * Notación: cada cadena tiene 16 pasos por compás (`|` separa compases y se ignora).
 * Batería: `x` golpe, `X` acento, `.` silencio. Bajo y melodía: un dígito o letra es el grado
 * de la escala (0–9, a–e = 10–14; pasa de octava solo), `.` silencio. El bajo se cuenta desde
 * la fundamental del acorde del compás.
 */
export type TrackId = "brisa" | "neon" | "pulso";

export interface TrackSection {
  kick: string;
  snare: string;
  hat: string;
  /** Dos compases. */
  bass: string;
  lead: string;
  /** Grado de la escala que hace de fundamental en cada compás. */
  chords: readonly [number, number];
}

export interface RitmoTrack {
  id: TrackId;
  name: { es: string; en: string };
  bpm: number;
  /** Nota MIDI de la tónica de la melodía. */
  root: number;
  /** Semitonos de la escala. */
  scale: readonly number[];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  /** Balanceo: cuánto se atrasan las semicorcheas impares (0 = derecho). */
  swing: number;
  sections: Readonly<Record<string, TrackSection>>;
  /** Orden de las secciones (cada una dura dos compases). */
  arrangement: readonly string[];
}

export const STEPS_PER_BAR = 16;
export const STEPS_PER_SECTION = 32;

const clean = (pattern: string) => pattern.replace(/[|\s]/g, "");

function section(
  drums: { kick: string; snare: string; hat: string },
  bass: string,
  lead: string,
  chords: readonly [number, number],
): TrackSection {
  return {
    kick: clean(drums.kick),
    snare: clean(drums.snare),
    hat: clean(drums.hat),
    bass: clean(bass),
    lead: clean(lead),
    chords,
  };
}

const REST = "................|................";

// ── Brisa: 96 BPM, pentatónica mayor de re. Tranquilo, para empezar. ─────────────────────
const brisaSoft = { kick: "x.......x.......", snare: "................", hat: "..x...x...x...x." };
const brisaBeat = { kick: "x.....x.x.......", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.xX" };

const brisa: RitmoTrack = {
  id: "brisa",
  name: { es: "Brisa", en: "Breeze" },
  bpm: 96,
  root: 62,
  scale: [0, 2, 4, 7, 9],
  leadWave: "triangle",
  bassWave: "sine",
  swing: 0.12,
  sections: {
    intro: section(brisaSoft, "0.......0.......|0.......0.......", REST, [0, 3]),
    a: section(
      brisaBeat,
      "0.....0.2.......|0.....0.4.......",
      "2...4...5...4...|2...1...2.......",
      [0, 3],
    ),
    b: section(
      brisaBeat,
      "0.....0.2.......|0.....0.2...4...",
      "5...4...2...4...|5...7...5.......",
      [4, 3],
    ),
    c: section(
      brisaBeat,
      "0...0...2...0...|0...0...4...2...",
      "7...5...4...5...|4...2...1...2...",
      [0, 4],
    ),
    d: section(
      brisaBeat,
      "0.....0.2.......|0...2...4...2...",
      "2...4.5...4.....|5...7.9...7.....",
      [3, 4],
    ),
    rest: section(
      brisaSoft,
      "0.......2.......|0.......4.......",
      "4.......5.......|2...............",
      [0, 3],
    ),
    end: section(
      brisaBeat,
      "0...0...0...0...|0...............",
      "5...4...2...1...|0...............",
      [3, 0],
    ),
  },
  arrangement: ["intro", "a", "b", "a", "c", "rest", "a", "b", "d", "c", "d", "end"],
};

// ── Neón: 118 BPM, la menor. Bombo en negras y bajo saltarín. ────────────────────────────
const neonBeat = { kick: "x...x...x...x...", snare: "....x.......x...", hat: "..x...x...x...xx" };
const neonDrive = { kick: "x...x...x...x.x.", snare: "....x.......x..x", hat: "x.xXx.xXx.xXx.xX" };
const neonBreak = { kick: "x.......x.......", snare: "............x...", hat: "x...x...x...x.x." };

const neon: RitmoTrack = {
  id: "neon",
  name: { es: "Neón", en: "Neon" },
  bpm: 118,
  root: 57,
  scale: [0, 2, 3, 5, 7, 8, 10],
  leadWave: "square",
  bassWave: "sawtooth",
  swing: 0,
  sections: {
    intro: section(neonBeat, "0.0...0.0.0...0.|0.0...0.0.0...0.", REST, [0, 5]),
    a: section(
      neonBeat,
      "0.0...0.0.0...4.|0.0...0.0.0...2.",
      "7...9...a...9...|7...4...7.......",
      [0, 5],
    ),
    b: section(
      neonBeat,
      "0.0...0.0.0...4.|0.0...0.0.2.4...",
      "9...a...b...9...|a...9...7.......",
      [3, 4],
    ),
    c: section(
      neonDrive,
      "0.0.7.0.0.0.7.0.|0.0.7.0.0.4.7.4.",
      "7...9.a...9...7.|9...a.b...a.....",
      [0, 5],
    ),
    d: section(
      neonDrive,
      "0.0.7.0.0.0.7.0.|0.0.7.0.4.4.2.2.",
      "b...a...9.a...9.|7...9.7...4.....",
      [3, 4],
    ),
    rest: section(
      neonBreak,
      "0...............|0...............",
      "7.......9.......|a.......7.......",
      [5, 4],
    ),
    end: section(
      neonDrive,
      "0.0.7.0.0.0.7.0.|0...............",
      "b...a...9...7...|7...............",
      [5, 0],
    ),
  },
  arrangement: [
    "intro",
    "a",
    "b",
    "a",
    "b",
    "c",
    "d",
    "rest",
    "a",
    "b",
    "c",
    "d",
    "c",
    "d",
    "rest",
    "end",
  ],
};

// ── Pulso: 138 BPM, mi dórico. El más rápido. ────────────────────────────────────────────
const pulsoBeat = { kick: "x...x...x...x...", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." };
const pulsoDrive = { kick: "x..xx...x..xx...", snare: "....x.......x.x.", hat: "xxXxxxXxxxXxxxXx" };
const pulsoBreak = { kick: "x...............", snare: "........x.......", hat: "x.x.x.x.x.x.x.x." };

const pulso: RitmoTrack = {
  id: "pulso",
  name: { es: "Pulso", en: "Pulse" },
  bpm: 138,
  root: 64,
  scale: [0, 2, 3, 5, 7, 9, 10],
  leadWave: "sawtooth",
  bassWave: "square",
  swing: 0,
  sections: {
    intro: section(pulsoBeat, "0..0..0.0..0..0.|0..0..0.0..0..0.", REST, [0, 0]),
    a: section(
      pulsoBeat,
      "0..0..0.0..0..4.|0..0..0.0..0..2.",
      "0...2...4...2...|3...4...2.......",
      [0, 3],
    ),
    b: section(
      pulsoBeat,
      "0..0..0.0..0..4.|0..0..0.0..2..4.",
      "4...5...7...5...|4...2...4.......",
      [5, 4],
    ),
    c: section(
      pulsoDrive,
      "0.70..0.0.70..0.|0.70..0.0.70.4.7",
      "7...5...4...5...|7...9...7...4...",
      [0, 3],
    ),
    d: section(
      pulsoDrive,
      "0.70..0.0.70..0.|0.70..0.4.4.2.2.",
      "9...7...5...7...|9...b...9...7...",
      [5, 4],
    ),
    e: section(
      pulsoDrive,
      "0.70..0.0.70..0.|0.70..0.0.70.4.7",
      "7...9...b...9...|7...5...4...2...",
      [3, 4],
    ),
    rest: section(
      pulsoBreak,
      "0...............|0.......0.......",
      "4.......5.......|7.......4.......",
      [3, 4],
    ),
    end: section(
      pulsoDrive,
      "0.70..0.0.70..0.|0...............",
      "b...9...7...4...|0...............",
      [4, 0],
    ),
  },
  arrangement: [
    "intro",
    "a",
    "b",
    "a",
    "b",
    "c",
    "d",
    "rest",
    "a",
    "b",
    "c",
    "d",
    "e",
    "d",
    "rest",
    "c",
    "e",
    "end",
  ],
};

export const RITMO_TRACKS: readonly RitmoTrack[] = [brisa, neon, pulso];

export function trackById(id: string): RitmoTrack {
  return RITMO_TRACKS.find((track) => track.id === id) ?? RITMO_TRACKS[0]!;
}

/** Duración de un paso (semicorchea) en segundos. */
export const stepSeconds = (track: RitmoTrack) => 60 / track.bpm / 4;

/** Duración del tema en segundos. */
export const trackSeconds = (track: RitmoTrack) =>
  track.arrangement.length * STEPS_PER_SECTION * stepSeconds(track);

/** Grado que marca un carácter del patrón, o −1 si es silencio. */
export function patternDegree(char: string | undefined): number {
  if (!char || char === ".") return -1;
  const value = parseInt(char, 36);
  return Number.isNaN(value) ? -1 : value;
}

/** Nota MIDI de un grado de la escala (los grados altos suben de octava). */
export function degreeNote(track: RitmoTrack, degree: number): number {
  const size = track.scale.length;
  const octave = Math.floor(degree / size);
  return track.root + octave * 12 + track.scale[((degree % size) + size) % size]!;
}

/** La sección que suena en un paso absoluto del tema (o `null` si ya terminó). */
export function sectionAt(track: RitmoTrack, step: number): TrackSection | null {
  const key = track.arrangement[Math.floor(step / STEPS_PER_SECTION)];
  return key ? (track.sections[key] ?? null) : null;
}
