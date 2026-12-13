/**
 * Arquero: lógica pura. Sos el arquero: las pelotas salen desde el fondo de la cancha hacia
 * el arco (que ocupa la pantalla) y se atajan poniendo un guante donde llegan.
 *
 * Espacio del plano del arco: `y` de 0 a 1 y `x` de 0 a `aspect` (altos de pantalla). Cada
 * pelota recorre `p` de 0 (patada) a 1 (línea del arco); `ballPosition()` da dónde se la ve
 * (posición y tamaño en pantalla) con perspectiva, comba y globo.
 */
import { seededRandom, type Random } from "@/lib/games/random";

export const ARQUERO = {
  maxBalls: 3,
  goals: 3,
  /** Radio de la pelota al llegar (altos de pantalla). */
  ballRadius: 0.075,
  /** Cuánto más chica se ve en el punto de la patada. */
  depth: 7,
  savePoints: 100,
  maxMultiplier: 5,
  /** Atajadas seguidas por cada escalón del multiplicador. */
  streakStep: 3,
  /** Margen del arco donde puede ir un tiro (fracción del ancho y del alto). */
  marginX: 0.1,
  top: 0.2,
  bottom: 0.86,
  /** Punto de la patada en la pantalla (x en fracción del ancho). */
  kickX: 0.5,
  kickY: 0.56,
} as const;

export const ARQUERO_EVENT = { kick: 1, save: 2, goal: 3 } as const;

export interface Ball {
  active: boolean;
  /** Avance de 0 a 1. */
  p: number;
  /** Segundos de vuelo. */
  flight: number;
  /** Dónde llega. */
  tx: number;
  ty: number;
  /** Comba lateral y altura del globo (altos de pantalla, en el plano del arco). */
  curve: number;
  loft: number;
  spin: number;
}

export interface Glove {
  x: number;
  y: number;
  r: number;
  visible: boolean;
}

export interface ArqueroEvent {
  type: number;
  x: number;
  y: number;
  value: number;
  hand: number;
}

export interface ArqueroState {
  aspect: number;
  time: number;
  score: number;
  saves: number;
  goals: number;
  shots: number;
  streak: number;
  bestStreak: number;
  over: boolean;
  balls: Ball[];
  events: ArqueroEvent[];
  eventCount: number;
  nextKick: number;
  random: Random;
}

export interface BallView {
  x: number;
  y: number;
  r: number;
}

const blankBall = (): Ball => ({
  active: false,
  p: 0,
  flight: 1,
  tx: 0,
  ty: 0,
  curve: 0,
  loft: 0,
  spin: 0,
});

export function createArquero(seed: number, aspect = 16 / 9): ArqueroState {
  return {
    aspect,
    time: 0,
    score: 0,
    saves: 0,
    goals: 0,
    shots: 0,
    streak: 0,
    bestStreak: 0,
    over: false,
    balls: Array.from({ length: ARQUERO.maxBalls }, blankBall),
    events: Array.from({ length: 8 }, () => ({ type: 0, x: 0, y: 0, value: 0, hand: 0 })),
    eventCount: 0,
    nextKick: 1,
    random: seededRandom(seed),
  };
}

export function resetArquero(state: ArqueroState, seed: number, aspect: number): void {
  state.aspect = aspect;
  state.time = 0;
  state.score = 0;
  state.saves = 0;
  state.goals = 0;
  state.shots = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.over = false;
  for (const ball of state.balls) ball.active = false;
  state.eventCount = 0;
  state.nextKick = 1;
  state.random = seededRandom(seed);
}

/** Dificultad de 0 a 1 según los tiros que ya salieron. */
export function arqueroDifficulty(shots: number): number {
  return Math.min(1, Math.max(0, shots) / 30);
}

/** Segundos que tarda la pelota en llegar. */
export function flightTime(difficulty: number): number {
  return 1.7 - 0.9 * difficulty;
}

/** Pausa entre un tiro resuelto y la patada siguiente. */
export function kickDelay(difficulty: number): number {
  return 1.1 - 0.65 * difficulty;
}

/** Multiplicador por atajadas seguidas. */
export function streakMultiplier(streak: number): number {
  return Math.min(ARQUERO.maxMultiplier, 1 + Math.floor(Math.max(0, streak) / ARQUERO.streakStep));
}

/** Dónde se ve la pelota (pantalla) en su avance actual. Escribe en `out`. */
export function ballPosition(ball: Ball, aspect: number, out: BallView): BallView {
  const p = ball.p < 0 ? 0 : ball.p > 1 ? 1 : ball.p;
  const arc = Math.sin(Math.PI * p);
  const kx = ARQUERO.kickX * aspect;
  // En el plano del arco: de la patada al destino, con comba y globo.
  const wx = kx + (ball.tx - kx) * p + ball.curve * arc;
  const wy = ARQUERO.kickY + (ball.ty - ARQUERO.kickY) * p - ball.loft * arc;
  // Perspectiva hacia el punto de fuga (el de la patada).
  const scale = 1 / (1 + (1 - p) * ARQUERO.depth);
  out.x = kx + (wx - kx) * scale;
  out.y = ARQUERO.kickY + (wy - ARQUERO.kickY) * scale;
  out.r = ARQUERO.ballRadius * scale;
  return out;
}

function emit(state: ArqueroState, type: number, x: number, y: number, value = 0, hand = 0): void {
  if (state.eventCount >= state.events.length) return;
  const event = state.events[state.eventCount++]!;
  event.type = type;
  event.x = x;
  event.y = y;
  event.value = value;
  event.hand = hand;
}

/** Patea una pelota nueva. */
export function kick(state: ArqueroState): Ball | null {
  const ball = state.balls.find((candidate) => !candidate.active);
  if (!ball) return null;
  const random = state.random;
  const difficulty = arqueroDifficulty(state.shots);
  // Al principio los tiros van al medio; después buscan los ángulos.
  const spread = 0.45 + 0.55 * difficulty;
  const half = (0.5 - ARQUERO.marginX) * state.aspect;
  const centreY = (ARQUERO.top + ARQUERO.bottom) / 2;
  const halfY = (ARQUERO.bottom - ARQUERO.top) / 2;
  ball.active = true;
  ball.p = 0;
  ball.flight = flightTime(difficulty) * (0.9 + random() * 0.2);
  ball.tx = state.aspect / 2 + (random() * 2 - 1) * half * spread;
  ball.ty = centreY + (random() * 2 - 1) * halfY * Math.min(1, spread + 0.2);
  ball.curve = (random() * 2 - 1) * (0.05 + 0.4 * difficulty);
  ball.loft = random() * (0.05 + 0.25 * difficulty);
  ball.spin = (random() * 2 - 1) * 9;
  state.shots++;
  emit(state, ARQUERO_EVENT.kick, ball.tx, ball.ty);
  return ball;
}

/** ¿Algún guante tapa el punto (x, y)? Devuelve el índice del guante o −1. */
export function coveringGlove(gloves: readonly Glove[], x: number, y: number): number {
  for (let i = 0; i < gloves.length; i++) {
    const glove = gloves[i]!;
    if (!glove.visible) continue;
    const reach = glove.r + ARQUERO.ballRadius * 0.55;
    const dx = glove.x - x;
    const dy = glove.y - y;
    if (dx * dx + dy * dy <= reach * reach) return i;
  }
  return -1;
}

export function stepArquero(state: ArqueroState, gloves: readonly Glove[], dt: number): number {
  state.eventCount = 0;
  if (state.over) return 0;
  state.time += dt;
  let flying = 0;
  for (const ball of state.balls) {
    if (!ball.active) continue;
    ball.p += dt / ball.flight;
    if (ball.p < 1) {
      flying++;
      continue;
    }
    ball.active = false;
    const hand = coveringGlove(gloves, ball.tx, ball.ty);
    if (hand >= 0) {
      state.streak++;
      state.saves++;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      // El multiplicador sale de las atajadas anteriores a esta.
      const value = ARQUERO.savePoints * streakMultiplier(state.streak - 1);
      state.score += value;
      emit(state, ARQUERO_EVENT.save, ball.tx, ball.ty, value, hand);
    } else {
      state.streak = 0;
      state.goals++;
      emit(state, ARQUERO_EVENT.goal, ball.tx, ball.ty);
      if (state.goals >= ARQUERO.goals) state.over = true;
    }
    state.nextKick = Math.max(state.nextKick, kickDelay(arqueroDifficulty(state.shots)));
  }
  if (state.over) return state.eventCount;
  state.nextKick -= dt;
  const difficulty = arqueroDifficulty(state.shots);
  // Con la dificultad alta puede salir un segundo tiro con el primero en el aire.
  const allowed = difficulty > 0.6 ? 2 : 1;
  if (state.nextKick <= 0 && flying < allowed) {
    kick(state);
    state.nextKick = flying + 1 < allowed ? 0.55 : kickDelay(difficulty);
  }
  return state.eventCount;
}

export function savePercent(state: ArqueroState): number {
  const total = state.saves + state.goals;
  return total === 0 ? 0 : Math.round((state.saves / total) * 100);
}
