/**
 * Sable: lógica pura (sin DOM). Auras que saltan en arco y se cortan pasando una mano rápido
 * por encima; las bombas de estática no se tocan.
 *
 * Espacio: `y` de 0 (arriba) a 1 (abajo) y `x` de 0 a `aspect`, todo en altos de pantalla.
 * `stepSable()` avanza un cuadro, deja lo que pasó en `state.events` (un arreglo fijo, sin
 * crear objetos) y devuelve cuántos eventos hubo. El azar entra por parámetro.
 */
import { seededRandom, type Random } from "@/lib/games/random";

export type SableMode = "classic" | "arcade";

export const SABLE = {
  maxOrbs: 24,
  maxEvents: 24,
  lives: 3,
  arcadeSeconds: 60,
  gravity: 1.5,
  /** Velocidad de la mano (altos de pantalla por segundo) a partir de la cual corta. */
  bladeSpeed: 1.1,
  /** El trazo perdona: corta un poco más allá del borde del aura. */
  reach: 1.2,
  /** Dos cortes de la misma mano con menos de esto entre sí son el mismo tajo (s). */
  chainWindow: 0.32,
  points: 10,
  goldPoints: 50,
  chainStep: 5,
  /** Un tajo de 3 o más auras suma esto por aura. */
  comboBonus: 10,
  bombPenalty: 100,
  /** Segundos sin bombas al empezar. */
  bombFree: 7,
  /** La dificultad llega al máximo a los… (s) */
  rampSeconds: 75,
} as const;

export const ORB = { aura: 0, gold: 1, bomb: 2 } as const;
export type OrbKind = (typeof ORB)[keyof typeof ORB];

export const SABLE_EVENT = {
  /** Un aura cortada: `value` = puntos, `chain` = cuántas van en el tajo. */
  slice: 1,
  /** Se tocó una bomba. */
  bomb: 2,
  /** Un aura cayó sin cortar. */
  drop: 3,
  /** Terminó un tajo de 3 o más: `value` = bonus, `chain` = auras. */
  combo: 4,
  /** Salió una tanda nueva. */
  launch: 5,
} as const;

export interface Orb {
  active: boolean;
  kind: OrbKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  spin: number;
  /** Tono (índice de la paleta de la vista). */
  hue: number;
  /** Ya estuvo a la vista (para contar la caída). */
  seen: boolean;
}

export interface SableEvent {
  type: number;
  x: number;
  y: number;
  r: number;
  kind: OrbKind;
  hue: number;
  /** Dirección del tajo (radianes). */
  angle: number;
  value: number;
  chain: number;
  hand: number;
}

export interface Blade {
  x: number;
  y: number;
  px: number;
  py: number;
  speed: number;
  visible: boolean;
}

export interface SableState {
  mode: SableMode;
  aspect: number;
  time: number;
  /** Solo en arcade: segundos que quedan. */
  left: number;
  lives: number;
  score: number;
  sliced: number;
  dropped: number;
  bombs: number;
  bestCombo: number;
  over: boolean;
  orbs: Orb[];
  events: SableEvent[];
  eventCount: number;
  /** Tajo en curso de cada mano. */
  chain: [number, number];
  chainAge: [number, number];
  nextWave: number;
  random: Random;
}

const blankOrb = (): Orb => ({
  active: false,
  kind: ORB.aura,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 0.07,
  angle: 0,
  spin: 0,
  hue: 0,
  seen: false,
});

const blankEvent = (): SableEvent => ({
  type: 0,
  x: 0,
  y: 0,
  r: 0,
  kind: ORB.aura,
  hue: 0,
  angle: 0,
  value: 0,
  chain: 0,
  hand: 0,
});

export function createSable(
  seed: number,
  mode: SableMode = "classic",
  aspect = 16 / 9,
): SableState {
  const state: SableState = {
    mode,
    aspect,
    time: 0,
    left: SABLE.arcadeSeconds,
    lives: SABLE.lives,
    score: 0,
    sliced: 0,
    dropped: 0,
    bombs: 0,
    bestCombo: 0,
    over: false,
    orbs: Array.from({ length: SABLE.maxOrbs }, blankOrb),
    events: Array.from({ length: SABLE.maxEvents }, blankEvent),
    eventCount: 0,
    chain: [0, 0],
    chainAge: [0, 0],
    nextWave: 0.6,
    random: seededRandom(seed),
  };
  return state;
}

export function resetSable(state: SableState, seed: number, mode: SableMode, aspect: number): void {
  state.mode = mode;
  state.aspect = aspect;
  state.time = 0;
  state.left = SABLE.arcadeSeconds;
  state.lives = SABLE.lives;
  state.score = 0;
  state.sliced = 0;
  state.dropped = 0;
  state.bombs = 0;
  state.bestCombo = 0;
  state.over = false;
  for (const orb of state.orbs) orb.active = false;
  state.eventCount = 0;
  state.chain[0] = state.chain[1] = 0;
  state.chainAge[0] = state.chainAge[1] = 0;
  state.nextWave = 0.6;
  state.random = seededRandom(seed);
}

/** Dificultad de 0 a 1 según el tiempo jugado (arcade arranca más arriba). */
export function sableDifficulty(time: number, mode: SableMode = "classic"): number {
  const base = mode === "arcade" ? 0.35 : 0;
  return Math.min(1, base + Math.max(0, time) / SABLE.rampSeconds);
}

/** Segundos entre tandas. */
export function waveInterval(difficulty: number): number {
  return 1.9 - 0.95 * difficulty;
}

/** Cuántas auras trae una tanda (sin contar la bomba). */
export function waveSize(difficulty: number, roll: number): number {
  return 1 + Math.floor(roll * (1.6 + difficulty * 3.2));
}

export function bombChance(time: number, difficulty: number): number {
  return time < SABLE.bombFree ? 0 : 0.14 + 0.3 * difficulty;
}

/** ¿El segmento (ax,ay)→(bx,by) pasa a menos de `r` del punto (cx,cy)? */
export function segmentHitsCircle(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  r: number,
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 1e-12 ? ((cx - ax) * dx + (cy - ay) * dy) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ox = ax + dx * t - cx;
  const oy = ay + dy * t - cy;
  return ox * ox + oy * oy <= r * r;
}

function emit(state: SableState, type: number, orb: Orb | null): SableEvent | null {
  if (state.eventCount >= state.events.length) return null;
  const event = state.events[state.eventCount++]!;
  event.type = type;
  event.x = orb?.x ?? 0;
  event.y = orb?.y ?? 0;
  event.r = orb?.r ?? 0;
  event.kind = orb?.kind ?? ORB.aura;
  event.hue = orb?.hue ?? 0;
  event.angle = 0;
  event.value = 0;
  event.chain = 0;
  event.hand = 0;
  return event;
}

/** Lanza un aura desde abajo, apuntando hacia el medio. */
export function launchOrb(state: SableState, kind: OrbKind): Orb | null {
  const orb = state.orbs.find((candidate) => !candidate.active);
  if (!orb) return null;
  const random = state.random;
  const span = state.aspect;
  orb.active = true;
  orb.kind = kind;
  orb.r = kind === ORB.gold ? 0.06 : kind === ORB.bomb ? 0.072 : 0.066 + random() * 0.022;
  orb.x = span * (0.14 + random() * 0.72);
  orb.y = 1 + orb.r;
  // Sube hasta entre el 12 % y el 45 % de la pantalla, y deriva hacia el centro.
  const apex = 0.12 + random() * 0.33;
  orb.vy = -Math.sqrt(2 * SABLE.gravity * (orb.y - apex));
  const flight = (2 * -orb.vy) / SABLE.gravity;
  const target = span * (0.25 + random() * 0.5);
  orb.vx = (target - orb.x) / flight;
  orb.angle = random() * Math.PI * 2;
  orb.spin = (random() - 0.5) * 5;
  orb.hue = Math.floor(random() * 6);
  orb.seen = false;
  return orb;
}

function spawnWave(state: SableState): void {
  const difficulty = sableDifficulty(state.time, state.mode);
  const random = state.random;
  const count = waveSize(difficulty, random());
  for (let i = 0; i < count; i++) {
    launchOrb(state, random() < 0.06 ? ORB.gold : ORB.aura);
  }
  if (random() < bombChance(state.time, difficulty)) launchOrb(state, ORB.bomb);
  if (difficulty > 0.7 && random() < 0.25) launchOrb(state, ORB.bomb);
  emit(state, SABLE_EVENT.launch, null);
  state.nextWave = waveInterval(difficulty) * (0.8 + random() * 0.4);
}

function closeChain(state: SableState, hand: number): void {
  const chain = state.chain[hand]!;
  state.chain[hand] = 0;
  if (chain < 3) return;
  const bonus = chain * SABLE.comboBonus;
  state.score += bonus;
  const event = emit(state, SABLE_EVENT.combo, null);
  if (event) {
    event.value = bonus;
    event.chain = chain;
    event.hand = hand;
  }
}

function loseLife(state: SableState): void {
  if (state.mode !== "classic") return;
  state.lives = Math.max(0, state.lives - 1);
  if (state.lives === 0) state.over = true;
}

/**
 * Avanza `dt` segundos con las manos de este cuadro. Devuelve la cantidad de eventos que
 * quedaron en `state.events`.
 */
export function stepSable(state: SableState, blades: readonly Blade[], dt: number): number {
  state.eventCount = 0;
  if (state.over) return 0;
  state.time += dt;

  // Física.
  for (const orb of state.orbs) {
    if (!orb.active) continue;
    orb.vy += SABLE.gravity * dt;
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    orb.angle += orb.spin * dt;
    if (orb.y < 1 - orb.r) orb.seen = true;
    if (orb.vy > 0 && orb.y > 1 + orb.r * 1.5) {
      orb.active = false;
      if (orb.kind !== ORB.bomb && orb.seen) {
        state.dropped++;
        emit(state, SABLE_EVENT.drop, orb);
        loseLife(state);
      }
    }
  }

  // Cortes.
  for (let hand = 0; hand < 2; hand++) {
    const blade = blades[hand];
    state.chainAge[hand]! += dt;
    if (state.chain[hand]! > 0 && state.chainAge[hand]! > SABLE.chainWindow)
      closeChain(state, hand);
    if (!blade || !blade.visible || blade.speed < SABLE.bladeSpeed) continue;
    for (const orb of state.orbs) {
      if (!orb.active || state.over) continue;
      if (
        !segmentHitsCircle(blade.px, blade.py, blade.x, blade.y, orb.x, orb.y, orb.r * SABLE.reach)
      ) {
        continue;
      }
      orb.active = false;
      const angle = Math.atan2(blade.y - blade.py, blade.x - blade.px);
      if (orb.kind === ORB.bomb) {
        state.bombs++;
        state.chain[hand] = 0;
        if (state.mode === "arcade") state.score = Math.max(0, state.score - SABLE.bombPenalty);
        const event = emit(state, SABLE_EVENT.bomb, orb);
        if (event) {
          event.angle = angle;
          event.hand = hand;
        }
        loseLife(state);
        continue;
      }
      const chain = state.chain[hand]! + 1;
      state.chain[hand] = chain;
      state.chainAge[hand] = 0;
      if (chain > state.bestCombo) state.bestCombo = chain;
      const value =
        (orb.kind === ORB.gold ? SABLE.goldPoints : SABLE.points) +
        SABLE.chainStep * Math.min(chain - 1, 6);
      state.score += value;
      state.sliced++;
      const event = emit(state, SABLE_EVENT.slice, orb);
      if (event) {
        event.angle = angle;
        event.value = value;
        event.chain = chain;
        event.hand = hand;
      }
    }
  }

  // Tandas y reloj.
  if (!state.over) {
    state.nextWave -= dt;
    if (state.nextWave <= 0) spawnWave(state);
    if (state.mode === "arcade") {
      state.left = Math.max(0, SABLE.arcadeSeconds - state.time);
      if (state.left <= 0) state.over = true;
    }
  }
  if (state.over) {
    closeChain(state, 0);
    closeChain(state, 1);
  }
  return state.eventCount;
}

/** Porcentaje de auras cortadas sobre las que salieron y ya se resolvieron. */
export function sableAccuracy(state: SableState): number {
  const total = state.sliced + state.dropped;
  return total === 0 ? 0 : Math.round((state.sliced / total) * 100);
}
