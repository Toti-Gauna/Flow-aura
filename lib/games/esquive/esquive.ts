/**
 * Esquive: lógica pura. Un túnel de neón por el que vienen paredes de luz con un hueco:
 * hay que inclinar el cuerpo para pasar por el hueco, y agacharse bajo las vigas.
 *
 * Espacio: la posición de la persona `px` va de −1 a 1 (ancho del túnel) y la profundidad
 * `z` de 1 (lejos) a 0 (donde está la persona).
 */
import { seededRandom, type Random } from "@/lib/games/random";

export const ESQUIVE = {
  lives: 3,
  maxWalls: 8,
  /** Medio ancho del cuerpo. */
  body: 0.1,
  /** Cuánto del recorrido de la inclinación llega a los bordes del túnel. */
  range: 0.9,
  /** Qué tan rápido sigue el cuerpo a la inclinación (1/s). */
  follow: 9,
  /** Agachado a partir de… (0–1) */
  duckAt: 0.5,
  /** Segundos sin daño después de un choque. */
  shield: 1.3,
  wallPoints: 10,
  shardPoints: 50,
  /** Medio ancho para agarrar una esquirla. */
  shardReach: 0.24,
  streakStep: 5,
  maxMultiplier: 5,
  rampSeconds: 90,
} as const;

export const WALL = { gap: 0, beam: 1 } as const;
export const ESQUIVE_EVENT = { pass: 1, hit: 2, shard: 3 } as const;

export interface Wall {
  active: boolean;
  kind: number;
  z: number;
  gapX: number;
  gapHalf: number;
  /** Trae una esquirla en el hueco (`shardX`), todavía sin agarrar. */
  shard: boolean;
  shardX: number;
}

export interface EsquiveState {
  time: number;
  distance: number;
  speed: number;
  px: number;
  ducking: boolean;
  lives: number;
  score: number;
  passed: number;
  shards: number;
  hits: number;
  streak: number;
  bestStreak: number;
  shield: number;
  over: boolean;
  walls: Wall[];
  nextWall: number;
  lastGap: number;
  /** Eventos del último paso (tipos) y su cantidad. */
  events: number[];
  eventValues: number[];
  eventCount: number;
  random: Random;
}

const blankWall = (): Wall => ({
  active: false,
  kind: WALL.gap,
  z: 1,
  gapX: 0,
  gapHalf: 0.4,
  shard: false,
  shardX: 0,
});

export function createEsquive(seed: number): EsquiveState {
  return {
    time: 0,
    distance: 0,
    speed: esquiveSpeed(0),
    px: 0,
    ducking: false,
    lives: ESQUIVE.lives,
    score: 0,
    passed: 0,
    shards: 0,
    hits: 0,
    streak: 0,
    bestStreak: 0,
    shield: 0,
    over: false,
    walls: Array.from({ length: ESQUIVE.maxWalls }, blankWall),
    nextWall: 1.2,
    lastGap: 0,
    events: new Array<number>(8).fill(0),
    eventValues: new Array<number>(8).fill(0),
    eventCount: 0,
    random: seededRandom(seed),
  };
}

export function resetEsquive(state: EsquiveState, seed: number): void {
  const fresh = createEsquive(seed);
  const { walls, events, eventValues } = state;
  for (const wall of walls) wall.active = false;
  Object.assign(state, fresh, { walls, events, eventValues });
}

export function esquiveDifficulty(time: number): number {
  return Math.min(1, Math.max(0, time) / ESQUIVE.rampSeconds);
}

/** Velocidad en profundidades por segundo. */
export function esquiveSpeed(time: number): number {
  return 0.4 + 0.5 * esquiveDifficulty(time);
}

/** Segundos entre paredes. */
export function wallInterval(difficulty: number): number {
  return 1.7 - 0.75 * difficulty;
}

/** Medio ancho del hueco. */
export function gapHalf(difficulty: number): number {
  return 0.44 - 0.16 * difficulty;
}

export function streakMultiplier(streak: number): number {
  return Math.min(ESQUIVE.maxMultiplier, 1 + Math.floor(Math.max(0, streak) / ESQUIVE.streakStep));
}

/** ¿El cuerpo en `px` (agachado o no) choca con la pared? */
export function collides(wall: Wall, px: number, ducking: boolean): boolean {
  if (wall.kind === WALL.beam) return !ducking;
  return Math.abs(px - wall.gapX) > wall.gapHalf - ESQUIVE.body;
}

function emit(state: EsquiveState, type: number, value = 0): void {
  if (state.eventCount >= state.events.length) return;
  state.events[state.eventCount] = type;
  state.eventValues[state.eventCount] = value;
  state.eventCount++;
}

export function spawnWall(state: EsquiveState): Wall | null {
  const wall = state.walls.find((candidate) => !candidate.active);
  if (!wall) return null;
  const random = state.random;
  const difficulty = esquiveDifficulty(state.time);
  wall.active = true;
  wall.z = 1;
  wall.kind = state.time > 8 && random() < 0.16 + 0.12 * difficulty ? WALL.beam : WALL.gap;
  wall.gapHalf = gapHalf(difficulty);
  // El hueco siguiente queda a una distancia que se llega a recorrer.
  const limit = ESQUIVE.range - wall.gapHalf + ESQUIVE.body;
  const jump = (0.5 + 0.7 * difficulty) * (random() * 2 - 1);
  wall.gapX = Math.max(-limit, Math.min(limit, state.lastGap + jump));
  wall.shard = wall.kind === WALL.gap && random() < 0.6;
  wall.shardX = wall.gapX + (random() * 2 - 1) * (wall.gapHalf - ESQUIVE.body) * 0.5;
  if (wall.kind === WALL.gap) state.lastGap = wall.gapX;
  return wall;
}

/** La pared más cercana que todavía no llegó (o `null`). */
export function nearestWall(state: EsquiveState): Wall | null {
  let nearest: Wall | null = null;
  for (const wall of state.walls) {
    if (wall.active && (!nearest || wall.z < nearest.z)) nearest = wall;
  }
  return nearest;
}

/**
 * Avanza `dt`. `lean` −1..1 (inclinación del cuerpo), `duck` 0..1 (qué tan agachado).
 * Devuelve cuántos eventos quedaron en `state.events`.
 */
export function stepEsquive(state: EsquiveState, lean: number, duck: number, dt: number): number {
  state.eventCount = 0;
  if (state.over) return 0;
  state.time += dt;
  state.speed = esquiveSpeed(state.time);
  state.distance += state.speed * dt;
  state.shield = Math.max(0, state.shield - dt);
  const target = Math.max(-1, Math.min(1, lean)) * ESQUIVE.range;
  state.px += (target - state.px) * Math.min(1, ESQUIVE.follow * dt);
  state.ducking = duck >= ESQUIVE.duckAt;

  for (const wall of state.walls) {
    if (!wall.active) continue;
    wall.z -= state.speed * dt;
    if (wall.z > 0) continue;
    wall.active = false;
    if (collides(wall, state.px, state.ducking)) {
      if (state.shield > 0) continue;
      state.hits++;
      state.streak = 0;
      state.lives = Math.max(0, state.lives - 1);
      state.shield = ESQUIVE.shield;
      emit(state, ESQUIVE_EVENT.hit);
      if (state.lives === 0) {
        state.over = true;
        return state.eventCount;
      }
      continue;
    }
    const value = ESQUIVE.wallPoints * streakMultiplier(state.streak);
    state.streak++;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    state.passed++;
    state.score += value;
    emit(state, ESQUIVE_EVENT.pass, value);
    if (wall.shard && Math.abs(state.px - wall.shardX) <= ESQUIVE.shardReach) {
      state.shards++;
      state.score += ESQUIVE.shardPoints;
      emit(state, ESQUIVE_EVENT.shard, ESQUIVE.shardPoints);
    }
  }

  state.nextWall -= dt;
  if (state.nextWall <= 0) {
    spawnWall(state);
    state.nextWall = wallInterval(esquiveDifficulty(state.time));
  }
  return state.eventCount;
}
