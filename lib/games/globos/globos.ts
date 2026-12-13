/**
 * Globos: lógica pura. Para los más chicos: los globos suben, cualquier mano que los toca
 * los revienta y no hay forma de perder. Dura 90 segundos.
 *
 * Espacio: `y` de 0 (arriba) a 1 (abajo), `x` de 0 a `aspect` (altos de pantalla).
 */
import { seededRandom, type Random } from "@/lib/games/random";

export const GLOBOS = {
  seconds: 90,
  max: 28,
  colors: 8,
  /** El toque perdona mucho: cuenta bastante más allá del borde del globo. */
  reach: 1.3,
  /** Radio de la mano (altos de pantalla). */
  hand: 0.06,
  /** Un globo estrella revienta a los que tiene cerca. */
  starRadius: 0.36,
  /** Notas de la escala (dos octavas de pentatónica): de izquierda a derecha, grave a agudo. */
  notes: 10,
} as const;

export const BALLOON = { round: 0, star: 1 } as const;

export interface Balloon {
  active: boolean;
  kind: number;
  x: number;
  y: number;
  r: number;
  /** Velocidad de subida (altos/s). */
  rise: number;
  /** Vaivén: centro, amplitud y fase. */
  cx: number;
  sway: number;
  phase: number;
  color: number;
}

export interface GlobosHand {
  x: number;
  y: number;
  visible: boolean;
}

export interface PopEvent {
  x: number;
  y: number;
  r: number;
  color: number;
  kind: number;
  hand: number;
  /** Índice de la nota (0 a `GLOBOS.notes − 1`). */
  note: number;
}

export interface GlobosState {
  aspect: number;
  time: number;
  left: number;
  popped: number;
  byHand: [number, number];
  over: boolean;
  balloons: Balloon[];
  events: PopEvent[];
  eventCount: number;
  nextSpawn: number;
  spawned: number;
  random: Random;
}

const blank = (): Balloon => ({
  active: false,
  kind: BALLOON.round,
  x: 0,
  y: 0,
  r: 0.1,
  rise: 0.15,
  cx: 0,
  sway: 0,
  phase: 0,
  color: 0,
});

export function createGlobos(seed: number, aspect = 16 / 9): GlobosState {
  const state: GlobosState = {
    aspect,
    time: 0,
    left: GLOBOS.seconds,
    popped: 0,
    byHand: [0, 0],
    over: false,
    balloons: Array.from({ length: GLOBOS.max }, blank),
    events: Array.from({ length: GLOBOS.max }, () => ({
      x: 0,
      y: 0,
      r: 0,
      color: 0,
      kind: 0,
      hand: 0,
      note: 0,
    })),
    eventCount: 0,
    nextSpawn: 0,
    spawned: 0,
    random: seededRandom(seed),
  };
  seedSky(state);
  return state;
}

export function resetGlobos(state: GlobosState, seed: number, aspect: number): void {
  state.aspect = aspect;
  state.time = 0;
  state.left = GLOBOS.seconds;
  state.popped = 0;
  state.byHand[0] = state.byHand[1] = 0;
  state.over = false;
  for (const balloon of state.balloons) balloon.active = false;
  state.eventCount = 0;
  state.nextSpawn = 0;
  state.spawned = 0;
  state.random = seededRandom(seed);
  seedSky(state);
}

/** Al empezar ya hay globos a la vista: nadie espera. */
function seedSky(state: GlobosState): void {
  for (let i = 0; i < 5; i++) {
    const balloon = spawnBalloon(state);
    if (balloon) balloon.y = 0.35 + state.random() * 0.5;
  }
}

/** Segundos entre globos: empieza tranquilo y se anima un poco. */
export function spawnInterval(time: number): number {
  return 0.7 - 0.25 * Math.min(1, Math.max(0, time) / 60);
}

export function spawnBalloon(state: GlobosState): Balloon | null {
  const balloon = state.balloons.find((candidate) => !candidate.active);
  if (!balloon) return null;
  const random = state.random;
  state.spawned++;
  balloon.active = true;
  // Uno de cada nueve es un globo estrella.
  balloon.kind = state.spawned % 9 === 0 ? BALLOON.star : BALLOON.round;
  balloon.r = balloon.kind === BALLOON.star ? 0.12 : 0.085 + random() * 0.04;
  balloon.cx = state.aspect * (0.08 + random() * 0.84);
  balloon.sway = 0.02 + random() * 0.05;
  balloon.phase = random() * Math.PI * 2;
  balloon.x = balloon.cx;
  balloon.y = 1 + balloon.r * 1.2;
  balloon.rise = 0.11 + random() * 0.09;
  balloon.color = Math.floor(random() * GLOBOS.colors);
  return balloon;
}

/** La nota de un globo sale de dónde está: a la izquierda grave, a la derecha aguda. */
export function noteAt(x: number, aspect: number): number {
  const index = Math.floor((x / aspect) * GLOBOS.notes);
  return Math.max(0, Math.min(GLOBOS.notes - 1, index));
}

/** Semitonos desde la tónica de cada nota (pentatónica mayor: siempre suena bien). */
export function noteSemitones(index: number): number {
  const scale = [0, 2, 4, 7, 9];
  return Math.floor(index / scale.length) * 12 + scale[index % scale.length]!;
}

function pop(state: GlobosState, balloon: Balloon, hand: number): void {
  balloon.active = false;
  state.popped++;
  state.byHand[hand as 0 | 1]++;
  if (state.eventCount < state.events.length) {
    const event = state.events[state.eventCount++]!;
    event.x = balloon.x;
    event.y = balloon.y;
    event.r = balloon.r;
    event.color = balloon.color;
    event.kind = balloon.kind;
    event.hand = hand;
    event.note = noteAt(balloon.x, state.aspect);
  }
  if (balloon.kind !== BALLOON.star) return;
  for (const other of state.balloons) {
    if (!other.active || other.kind === BALLOON.star) continue;
    const dx = other.x - balloon.x;
    const dy = other.y - balloon.y;
    if (dx * dx + dy * dy <= GLOBOS.starRadius * GLOBOS.starRadius) pop(state, other, hand);
  }
}

/** Avanza `dt`. Devuelve cuántos globos se reventaron (quedan en `state.events`). */
export function stepGlobos(state: GlobosState, hands: readonly GlobosHand[], dt: number): number {
  state.eventCount = 0;
  if (state.over) return 0;
  state.time += dt;
  state.left = Math.max(0, GLOBOS.seconds - state.time);

  for (const balloon of state.balloons) {
    if (!balloon.active) continue;
    balloon.y -= balloon.rise * dt;
    balloon.x = balloon.cx + Math.sin(state.time * 1.3 + balloon.phase) * balloon.sway;
    // Se fue por arriba: no pasa nada.
    if (balloon.y < -balloon.r * 1.6) balloon.active = false;
  }

  for (let h = 0; h < hands.length && h < 2; h++) {
    const hand = hands[h]!;
    if (!hand.visible) continue;
    for (const balloon of state.balloons) {
      if (!balloon.active) continue;
      const reach = balloon.r * GLOBOS.reach + GLOBOS.hand;
      const dx = balloon.x - hand.x;
      const dy = balloon.y - hand.y;
      if (dx * dx + dy * dy <= reach * reach) pop(state, balloon, h);
    }
  }

  state.nextSpawn -= dt;
  if (state.nextSpawn <= 0) {
    spawnBalloon(state);
    state.nextSpawn = spawnInterval(state.time);
  }
  if (state.left <= 0) state.over = true;
  return state.eventCount;
}
