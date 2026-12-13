/**
 * Guantes: lógica pura. Entrenamiento de boxeo con luz: se encienden blancos y hay que
 * pegarles (un golpe rápido, o el puño cerrado sobre el blanco), y cada tanto viene un golpe
 * anunciado que se esquiva inclinándose o agachándose. Tres rounds de 45 s con descanso.
 *
 * Espacio: `y` de 0 a 1 y `x` de 0 a `aspect` (altos de pantalla).
 */
import { seededRandom, type Random } from "@/lib/games/random";

export const GUANTES = {
  rounds: 3,
  roundSeconds: 45,
  restSeconds: 8,
  maxPads: 4,
  padRadius: 0.11,
  /** Velocidad de la mano (altos/s) que cuenta como golpe. */
  punchSpeed: 0.9,
  /** Crecimiento de la mano por segundo que cuenta como golpe hacia adelante. */
  thrust: 1.2,
  hitPoints: 50,
  /** Bonus por pegar fuerte (a velocidad `powerSpeed` o más). */
  powerPoints: 50,
  powerSpeed: 3,
  /** Pegar con la mano del color del blanco multiplica. */
  rightHand: 1.5,
  dodgePoints: 100,
  takenPenalty: 50,
  /** Aviso antes de un golpe (s). */
  warn: 1.15,
  /** Cuánto hay que inclinarse o agacharse para esquivar. */
  leanAt: 0.3,
  duckAt: 0.5,
  comboStep: 8,
  maxMultiplier: 3,
  /** Energía que llena la barra. */
  energyGoal: 60,
} as const;

export const BLOW = { fromLeft: 0, fromRight: 1, high: 2 } as const;
export const GUANTES_EVENT = {
  hit: 1,
  miss: 2,
  warn: 3,
  dodge: 4,
  taken: 5,
  round: 6,
  rest: 7,
} as const;

export interface Pad {
  active: boolean;
  x: number;
  y: number;
  /** 0 = mano izquierda, 1 = derecha. */
  hand: number;
  age: number;
  life: number;
}

export interface Fist {
  x: number;
  y: number;
  speed: number;
  thrust: number;
  fist: boolean;
  visible: boolean;
}

export interface GuantesEvent {
  type: number;
  x: number;
  y: number;
  value: number;
  hand: number;
}

export interface GuantesState {
  aspect: number;
  time: number;
  round: number;
  resting: boolean;
  /** Segundos que quedan del round o del descanso. */
  left: number;
  score: number;
  punches: number;
  shown: number;
  dodged: number;
  taken: number;
  combo: number;
  bestCombo: number;
  energy: number;
  over: boolean;
  pads: Pad[];
  /** Golpe anunciado: tipo y segundos hasta el impacto (−1 si no hay). */
  blow: number;
  blowIn: number;
  nextPad: number;
  nextBlow: number;
  nextHand: number;
  events: GuantesEvent[];
  eventCount: number;
  random: Random;
}

export function createGuantes(seed: number, aspect = 16 / 9): GuantesState {
  return {
    aspect,
    time: 0,
    round: 1,
    resting: false,
    left: GUANTES.roundSeconds,
    score: 0,
    punches: 0,
    shown: 0,
    dodged: 0,
    taken: 0,
    combo: 0,
    bestCombo: 0,
    energy: 0,
    over: false,
    pads: Array.from({ length: GUANTES.maxPads }, () => ({
      active: false,
      x: 0,
      y: 0,
      hand: 0,
      age: 0,
      life: 1,
    })),
    blow: -1,
    blowIn: 0,
    nextPad: 0.6,
    nextBlow: 7,
    nextHand: 0,
    events: Array.from({ length: 12 }, () => ({ type: 0, x: 0, y: 0, value: 0, hand: 0 })),
    eventCount: 0,
    random: seededRandom(seed),
  };
}

export function resetGuantes(state: GuantesState, seed: number, aspect: number): void {
  const { pads, events } = state;
  for (const pad of pads) pad.active = false;
  Object.assign(state, createGuantes(seed, aspect), { pads, events });
}

/** Dificultad de 0 a 1 según el round y cuánto va de él. */
export function guantesDifficulty(round: number, left: number): number {
  const progress = 1 - Math.max(0, Math.min(1, left / GUANTES.roundSeconds));
  return Math.min(1, (round - 1 + progress) / GUANTES.rounds);
}

/** Segundos que un blanco queda encendido y pausa entre blancos. */
export const padLife = (difficulty: number) => 1.9 - 0.75 * difficulty;
export const padInterval = (difficulty: number) => 1 - 0.45 * difficulty;

export function comboMultiplier(combo: number): number {
  return Math.min(GUANTES.maxMultiplier, 1 + Math.floor(Math.max(0, combo) / GUANTES.comboStep));
}

/** ¿Esa mano está pegando? (rápida, hacia adelante o con el puño cerrado) */
export function isPunch(fist: Fist): boolean {
  return (
    fist.visible && (fist.fist || fist.speed >= GUANTES.punchSpeed || fist.thrust >= GUANTES.thrust)
  );
}

/** ¿Se esquiva ese golpe con esta postura? */
export function dodges(blow: number, lean: number, duck: number): boolean {
  if (blow === BLOW.high) return duck >= GUANTES.duckAt;
  // Viene de la izquierda: hay que irse a la derecha (y al revés).
  return blow === BLOW.fromLeft ? lean >= GUANTES.leanAt : lean <= -GUANTES.leanAt;
}

function emit(state: GuantesState, type: number, x = 0, y = 0, value = 0, hand = 0): void {
  if (state.eventCount >= state.events.length) return;
  const event = state.events[state.eventCount++]!;
  event.type = type;
  event.x = x;
  event.y = y;
  event.value = value;
  event.hand = hand;
}

export function lightPad(state: GuantesState): Pad | null {
  const pad = state.pads.find((candidate) => !candidate.active);
  if (!pad) return null;
  const random = state.random;
  const difficulty = guantesDifficulty(state.round, state.left);
  pad.active = true;
  pad.hand = state.nextHand;
  // Alterna izquierda y derecha; a veces repite para romper el ritmo.
  state.nextHand = random() < 0.2 ? state.nextHand : 1 - state.nextHand;
  // Cada mano pega de su lado; con dificultad, a veces cruzado.
  const cross = random() < 0.2 * difficulty;
  const side = cross ? 1 - pad.hand : pad.hand;
  const fx = side === 0 ? 0.16 + random() * 0.28 : 0.56 + random() * 0.28;
  pad.x = fx * state.aspect;
  pad.y = 0.26 + random() * 0.46;
  pad.age = 0;
  pad.life = padLife(difficulty);
  return pad;
}

export function stepGuantes(
  state: GuantesState,
  fists: readonly Fist[],
  lean: number,
  duck: number,
  dt: number,
): number {
  state.eventCount = 0;
  if (state.over) return 0;
  state.time += dt;
  state.left -= dt;

  if (state.resting) {
    if (state.left <= 0) {
      state.resting = false;
      state.round++;
      state.left = GUANTES.roundSeconds;
      state.nextPad = 0.6;
      state.nextBlow = 6;
      emit(state, GUANTES_EVENT.round, 0, 0, state.round);
    }
    return state.eventCount;
  }

  let both = 0;
  for (let h = 0; h < fists.length && h < 2; h++) if (fists[h]!.visible) both++;

  // Blancos: golpes y vencimientos.
  for (const pad of state.pads) {
    if (!pad.active) continue;
    pad.age += dt;
    let struck = -1;
    for (let h = 0; h < fists.length && h < 2; h++) {
      const fist = fists[h]!;
      if (!isPunch(fist)) continue;
      const dx = fist.x - pad.x;
      const dy = fist.y - pad.y;
      const reach = GUANTES.padRadius * 1.15;
      if (dx * dx + dy * dy <= reach * reach) {
        struck = h;
        // Si las dos manos llegan, vale la del color del blanco.
        if (h === pad.hand) break;
      }
    }
    if (struck >= 0) {
      const fist = fists[struck]!;
      const power = Math.min(1, fist.speed / GUANTES.powerSpeed);
      const correct = both < 2 || struck === pad.hand;
      const value = Math.round(
        (GUANTES.hitPoints + GUANTES.powerPoints * power) *
          (correct && both === 2 ? GUANTES.rightHand : 1) *
          comboMultiplier(state.combo),
      );
      pad.active = false;
      state.score += value;
      state.punches++;
      state.shown++;
      state.combo++;
      if (state.combo > state.bestCombo) state.bestCombo = state.combo;
      state.energy += 0.4 + 0.6 * power;
      emit(state, GUANTES_EVENT.hit, pad.x, pad.y, value, struck);
    } else if (pad.age >= pad.life) {
      pad.active = false;
      state.shown++;
      state.combo = 0;
      emit(state, GUANTES_EVENT.miss, pad.x, pad.y);
    }
  }

  // Golpe anunciado.
  if (state.blow >= 0) {
    state.blowIn -= dt;
    if (state.blowIn <= 0) {
      if (dodges(state.blow, lean, duck)) {
        state.dodged++;
        state.score += GUANTES.dodgePoints;
        state.energy += 0.5;
        emit(state, GUANTES_EVENT.dodge, 0, 0, GUANTES.dodgePoints, state.blow);
      } else {
        state.taken++;
        state.combo = 0;
        state.score = Math.max(0, state.score - GUANTES.takenPenalty);
        emit(state, GUANTES_EVENT.taken, 0, 0, GUANTES.takenPenalty, state.blow);
      }
      state.blow = -1;
    }
  } else {
    state.nextBlow -= dt;
    if (state.nextBlow <= 0 && state.left > GUANTES.warn + 1) {
      state.blow = Math.floor(state.random() * 3);
      state.blowIn = GUANTES.warn;
      state.nextBlow = 6 + state.random() * 4;
      emit(state, GUANTES_EVENT.warn, 0, 0, 0, state.blow);
    }
  }

  state.nextPad -= dt;
  if (state.nextPad <= 0 && state.left > 0.8) {
    lightPad(state);
    state.nextPad = padInterval(guantesDifficulty(state.round, state.left));
  }

  if (state.left <= 0) {
    // Fin del round: los blancos encendidos no cuentan.
    for (const pad of state.pads) pad.active = false;
    state.blow = -1;
    if (state.round >= GUANTES.rounds) {
      state.left = 0;
      state.over = true;
    } else {
      state.resting = true;
      state.left = GUANTES.restSeconds;
      emit(state, GUANTES_EVENT.rest, 0, 0, state.round);
    }
  }
  return state.eventCount;
}

export function punchAccuracy(state: GuantesState): number {
  return state.shown === 0 ? 0 : Math.round((state.punches / state.shown) * 100);
}

/** Barra de energía de 0 a 1. */
export function energyMeter(state: GuantesState): number {
  return Math.min(1, state.energy / GUANTES.energyGoal);
}
