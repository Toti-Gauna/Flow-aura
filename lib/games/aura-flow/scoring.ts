import type { Difficulty } from "./words";

/** Puntaje de equipo. Todo el Aura es compartido: no hay puntos individuales. */

export const BASE_POINTS: Record<Difficulty, number> = { 1: 100, 2: 150, 3: 220 };
export const TIME_BONUS_RATIO = 0.5;
export const COMBO_STEP = 0.25;
export const COMBO_MAX_MULTIPLIER = 2;
export const HINT_PENALTY = 0.2;
export const PASS_PENALTY = 0.5;

/** Referencia para las estrellas: base + bonus de tiempo completo, sin combo. */
export function roundMaxPoints(difficulty: Difficulty): number {
  return Math.round(BASE_POINTS[difficulty] * (1 + TIME_BONUS_RATIO));
}

export interface SolvedRoundInput {
  difficulty: Difficulty;
  remainingMs: number;
  totalMs: number;
  /** Rondas resueltas seguidas antes de esta. */
  combo: number;
  hintsUsed: number;
  passed: boolean;
}

export function comboMultiplier(combo: number): number {
  return Math.min(COMBO_MAX_MULTIPLIER, 1 + COMBO_STEP * Math.max(0, combo));
}

export function scoreSolvedRound(input: SolvedRoundInput): number {
  const base = BASE_POINTS[input.difficulty];
  const timeRatio =
    input.totalMs > 0 ? Math.min(1, Math.max(0, input.remainingMs / input.totalMs)) : 0;
  let points = (base + base * TIME_BONUS_RATIO * timeRatio) * comboMultiplier(input.combo);
  points *= Math.max(0, 1 - HINT_PENALTY * input.hintsUsed);
  if (input.passed) points *= 1 - PASS_PENALTY;
  return Math.round(points);
}

/** 1, 2 o 3 estrellas al llegar al 50 %, 75 % o 100 % del Aura de referencia. */
export function starsFor(aura: number, maxAura: number): 0 | 1 | 2 | 3 {
  if (maxAura <= 0) return 0;
  const ratio = aura / maxAura;
  if (ratio >= 1) return 3;
  if (ratio >= 0.75) return 2;
  if (ratio >= 0.5) return 1;
  return 0;
}
