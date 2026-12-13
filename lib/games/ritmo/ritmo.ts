/**
 * Ritmo: lógica pura. Las notas salen de la melodía del tema (`buildChart`), viajan por
 * cuatro carriles hacia cuatro parches (dos por lado, a la altura de las manos) y se golpean
 * llevando una mano al parche justo cuando llegan.
 *
 * Todo el tiempo está en segundos del tema (el reloj de audio), nunca en cuadros.
 */
import {
  patternDegree,
  sectionAt,
  STEPS_PER_SECTION,
  stepSeconds,
  trackSeconds,
  type RitmoTrack,
} from "./tracks";

export const RITMO = {
  lanes: 4,
  /** Ventanas de acierto (± segundos). */
  perfect: 0.08,
  good: 0.17,
  /** Segundos que tarda una nota en recorrer el carril. */
  travel: 1.5,
  /** Separación mínima entre notas (s): que se llegue de un parche a otro. */
  minGap: 0.42,
  perfectPoints: 100,
  goodPoints: 50,
  /** Cada tantos aciertos seguidos sube el multiplicador (hasta `maxMultiplier`). */
  comboStep: 10,
  maxMultiplier: 4,
  /** Radio del parche (altos de pantalla). */
  padRadius: 0.135,
} as const;

/** Centro de cada parche: `fx` es fracción del ancho; `y`, del alto. De izquierda a derecha. */
export const RITMO_PADS: readonly { fx: number; y: number }[] = [
  { fx: 0.12, y: 0.44 },
  { fx: 0.3, y: 0.76 },
  { fx: 0.7, y: 0.76 },
  { fx: 0.88, y: 0.44 },
];

export const JUDGE = { pending: 0, perfect: 1, good: 2, miss: 3 } as const;

export interface RitmoNote {
  t: number;
  lane: number;
  judge: number;
}

export interface RitmoState {
  notes: RitmoNote[];
  duration: number;
  /** Primera nota sin resolver. */
  cursor: number;
  score: number;
  combo: number;
  bestCombo: number;
  perfect: number;
  good: number;
  miss: number;
  over: boolean;
}

/**
 * Las notas del juego: una por cada nota de la melodía, salteando las que quedan demasiado
 * cerca de la anterior. El carril sigue el dibujo de la melodía: si sube, un carril a la
 * derecha; si baja, a la izquierda (rebota en los bordes).
 */
export function buildChart(track: RitmoTrack): RitmoNote[] {
  const notes: RitmoNote[] = [];
  const step = stepSeconds(track);
  const total = track.arrangement.length * STEPS_PER_SECTION;
  let lane = 1;
  let direction = 1;
  let lastDegree = -1;
  let lastTime = -Infinity;
  for (let i = 0; i < total; i++) {
    const section = sectionAt(track, i);
    const degree = patternDegree(section?.lead[i % STEPS_PER_SECTION]);
    if (degree < 0) continue;
    const t = i * step;
    if (t - lastTime < RITMO.minGap - 1e-6) continue;
    if (lastDegree >= 0 && degree !== lastDegree) {
      direction = degree > lastDegree ? 1 : -1;
      if (lane + direction < 0 || lane + direction >= RITMO.lanes) direction = -direction;
      lane += direction;
    }
    notes.push({ t, lane, judge: JUDGE.pending });
    lastDegree = degree;
    lastTime = t;
  }
  return notes;
}

export function createRitmo(track: RitmoTrack): RitmoState {
  return {
    notes: buildChart(track),
    duration: trackSeconds(track),
    cursor: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    perfect: 0,
    good: 0,
    miss: 0,
    over: false,
  };
}

export function comboMultiplier(combo: number): number {
  return Math.min(RITMO.maxMultiplier, 1 + Math.floor(Math.max(0, combo) / RITMO.comboStep));
}

/**
 * Un golpe en el carril `lane` en el segundo `t`. Resuelve la nota pendiente más cercana de
 * ese carril si está en la ventana y devuelve el juicio (`JUDGE.perfect`, `JUDGE.good`) o
 * `JUDGE.pending` si no había nada que golpear (un golpe al aire no castiga).
 */
export function strike(state: RitmoState, lane: number, t: number): number {
  if (state.over) return JUDGE.pending;
  let best: RitmoNote | null = null;
  let bestDelta = Infinity;
  for (let i = state.cursor; i < state.notes.length; i++) {
    const note = state.notes[i]!;
    if (note.t - t > RITMO.good) break;
    if (note.judge !== JUDGE.pending || note.lane !== lane) continue;
    const delta = Math.abs(note.t - t);
    if (delta <= RITMO.good && delta < bestDelta) {
      best = note;
      bestDelta = delta;
    }
  }
  if (!best) return JUDGE.pending;
  const perfect = bestDelta <= RITMO.perfect;
  best.judge = perfect ? JUDGE.perfect : JUDGE.good;
  state.score += (perfect ? RITMO.perfectPoints : RITMO.goodPoints) * comboMultiplier(state.combo);
  state.combo++;
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;
  if (perfect) state.perfect++;
  else state.good++;
  return best.judge;
}

/**
 * Avanza el tema hasta `t`: las notas que ya pasaron sin golpe son fallos. Devuelve cuántas
 * se fallaron en este paso (y deja la última en `missedLane`).
 */
export function advance(state: RitmoState, t: number): number {
  let missed = 0;
  while (state.cursor < state.notes.length) {
    const note = state.notes[state.cursor]!;
    if (note.judge === JUDGE.pending) {
      if (t - note.t <= RITMO.good) break;
      note.judge = JUDGE.miss;
      state.miss++;
      state.combo = 0;
      missed++;
    }
    state.cursor++;
  }
  if (t >= state.duration) state.over = true;
  return missed;
}

/** Precisión de 0 a 100: un perfecto vale 1; un bien, 0,6. */
export function accuracy(state: RitmoState): number {
  const total = state.notes.length;
  if (total === 0) return 0;
  return Math.round(((state.perfect + state.good * 0.6) / total) * 1000) / 10;
}

export type Grade = "S" | "A" | "B" | "C" | "D";

export function grade(percent: number): Grade {
  if (percent >= 95) return "S";
  if (percent >= 85) return "A";
  if (percent >= 70) return "B";
  if (percent >= 50) return "C";
  return "D";
}

/** En qué parche está el punto (x en altos de pantalla, como `y`), o −1. */
export function padAt(
  x: number,
  y: number,
  aspect: number,
  radius: number = RITMO.padRadius,
): number {
  for (let lane = 0; lane < RITMO_PADS.length; lane++) {
    const pad = RITMO_PADS[lane]!;
    const dx = x - pad.fx * aspect;
    const dy = y - pad.y;
    if (dx * dx + dy * dy <= radius * radius) return lane;
  }
  return -1;
}
