/**
 * Vuelo: la lógica pura del juego (sin three.js ni DOM). Un avión avanza sin fin por un
 * fiordo entre montañas, pasando por aros de luz. Todo el recorrido sale de una semilla:
 * la misma semilla da el mismo terreno y los mismos aros, y nada se guarda (el aro número
 * `i` se calcula cuando hace falta), así que el curso no tiene fin ni ocupa memoria.
 *
 * Ejes: `x` a la derecha, `y` arriba y `d` la distancia recorrida (en la escena, z = −d).
 * `stepFlight()` muta el estado y no crea objetos: se llama en cada cuadro.
 */

export const FLIGHT = {
  /** Velocidad de crucero al despegar y lo máximo que suma con la distancia (u/s). */
  baseSpeed: 40,
  extraSpeed: 40,
  /** Distancia en la que se llega a la velocidad máxima. */
  rampDistance: 9000,
  /** Cuánto acelera un aro, y por cuánto tiempo (s). */
  boostFactor: 1.32,
  boostSeconds: 1.4,
  goldBoostSeconds: 2.6,
  /** Inclinación máxima (rad) y velocidad lateral y vertical a fondo (u/s). */
  maxBank: 0.95,
  lateral: 34,
  climb: 22,
  ceiling: 72,
  /** Hasta dónde se puede alejar del eje del recorrido. */
  corridor: 85,
  /** Segundos que dura un tanque sin pasar por ningún aro. */
  fuelSeconds: 26,
  ringFuel: 0.17,
  goldFuel: 0.36,
  lives: 3,
  /** Segundos de protección después de un golpe. */
  shieldSeconds: 2.2,
  ringSpacing: 62,
  firstRing: 110,
  ringPoints: 50,
  maxCombo: 8,
  /** Cada cuántos aros hay uno dorado. */
  goldEvery: 6,
} as const;

export const FLIGHT_EVENT = { ring: 1, gold: 2, miss: 4, crash: 8, over: 16 } as const;

export interface FlightState {
  seed: number;
  /** Fases del terreno y del recorrido (salen de la semilla). */
  phases: Float32Array;
  time: number;
  x: number;
  y: number;
  d: number;
  vx: number;
  vy: number;
  /** Ángulos del avión (rad), para dibujarlo. */
  bank: number;
  pitch: number;
  speed: number;
  boost: number;
  fuel: number;
  lives: number;
  points: number;
  combo: number;
  bestCombo: number;
  rings: number;
  missed: number;
  /** Índice del próximo aro por cruzar. */
  next: number;
  shield: number;
  over: boolean;
}

export interface Ring {
  x: number;
  y: number;
  d: number;
  radius: number;
  gold: boolean;
}

/** Número 0–1 determinista para un índice y una semilla. */
export function hash(index: number, seed: number): number {
  let h = Math.imul(index ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed | 0, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Fases (0–2π) que distinguen un recorrido de otro. Van también al shader del terreno. */
export function flightPhases(seed: number): Float32Array {
  const phases = new Float32Array(8);
  for (let i = 0; i < phases.length; i++) phases[i] = hash(i + 1, seed) * Math.PI * 2;
  return phases;
}

/** El eje del recorrido: por dónde serpentea el fiordo. */
export function pathX(d: number, phases: Float32Array): number {
  return 46 * Math.sin(d * 0.0041 + phases[4]!) + 22 * Math.sin(d * 0.0097 + phases[5]!);
}

function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/**
 * Altura del terreno (negativa = bajo el mar). Solo senos y cosenos: el shader del terreno
 * (`components/games/vuelo`) repite esta misma cuenta en la GPU, con las mismas fases.
 */
export function terrainHeight(x: number, d: number, phases: Float32Array): number {
  const ridge =
    0.5 +
    0.5 *
      Math.sin(x * 0.021 + 1.7 * Math.sin(d * 0.013 + phases[0]!)) *
      Math.cos(d * 0.017 + 1.3 * Math.sin(x * 0.011 + phases[1]!));
  const detail = 0.5 + 0.5 * Math.sin(x * 0.063 + phases[2]!) * Math.sin(d * 0.057 + phases[3]!);
  const base = ridge * 0.75 + detail * 0.25;
  const valley = smoothstep(18, 110, Math.abs(x - pathX(d, phases)));
  return base * base * 95 * (0.3 + 0.7 * valley) - 9;
}

/** El suelo sobre el que se puede chocar: el terreno o el mar. */
export function groundHeight(x: number, d: number, phases: Float32Array): number {
  return Math.max(0, terrainHeight(x, d, phases));
}

/** El aro número `index` (desde 0). Escribe en `out` y lo devuelve. */
export function ringAt(index: number, phases: Float32Array, out: Ring): Ring {
  const d = FLIGHT.firstRing + index * FLIGHT.ringSpacing;
  const reach = Math.min(22, 7 + index * 0.35);
  const offset = reach * Math.sin(index * 0.9 + phases[6]!) * Math.sin(index * 0.37 + phases[7]!);
  const x = pathX(d, phases) + offset;
  const lift = 11 + 13 * (0.5 + 0.5 * Math.sin(index * 0.61 + phases[6]! * 2));
  out.x = x;
  out.y = Math.min(FLIGHT.ceiling - 8, groundHeight(x, d, phases) + lift);
  out.d = d;
  out.gold = index % FLIGHT.goldEvery === FLIGHT.goldEvery - 1;
  out.radius = (out.gold ? 5.2 : 6.4) - Math.min(1.2, index * 0.02);
  return out;
}

export function createFlight(seed: number): FlightState {
  const state: FlightState = {
    seed,
    phases: flightPhases(seed),
    time: 0,
    x: 0,
    y: 0,
    d: 0,
    vx: 0,
    vy: 0,
    bank: 0,
    pitch: 0,
    speed: FLIGHT.baseSpeed,
    boost: 0,
    fuel: 1,
    lives: FLIGHT.lives,
    points: 0,
    combo: 0,
    bestCombo: 0,
    rings: 0,
    missed: 0,
    next: 0,
    shield: 0,
    over: false,
  };
  state.x = pathX(0, state.phases);
  state.y = groundHeight(state.x, 0, state.phases) + 20;
  return state;
}

/** Reinicia un estado ya creado con otra semilla (sin crear objetos nuevos, salvo las fases). */
export function resetFlight(state: FlightState, seed: number): FlightState {
  return Object.assign(state, createFlight(seed));
}

/** Puntaje que se muestra: los aros más la distancia. */
export function flightScore(state: FlightState): number {
  return Math.floor(state.points + state.d * 0.1);
}

/** Multiplicador del combo actual (1 a `maxCombo`). */
export function comboMultiplier(combo: number): number {
  return Math.max(1, Math.min(FLIGHT.maxCombo, combo));
}

const ring: Ring = { x: 0, y: 0, d: 0, radius: 0, gold: false };

/**
 * Avanza el vuelo `dt` segundos con los controles (`roll` y `pitch` de −1 a 1). Devuelve los
 * eventos del paso (`FLIGHT_EVENT`, combinados con |). Con `demo`, vuela sin gastar
 * combustible, sin chocar y sin sumar (para el fondo de los carteles).
 */
export function stepFlight(
  state: FlightState,
  roll: number,
  pitch: number,
  dt: number,
  demo = false,
): number {
  if (state.over || dt <= 0) return 0;
  let events = 0;
  const phases = state.phases;
  state.time += dt;

  const cruise = FLIGHT.baseSpeed + FLIGHT.extraSpeed * Math.min(1, state.d / FLIGHT.rampDistance);
  const target = cruise * (state.boost > 0 ? FLIGHT.boostFactor : 1);
  state.speed += (target - state.speed) * Math.min(1, dt * (target > state.speed ? 3 : 1.2));
  state.boost = Math.max(0, state.boost - dt);
  const factor = Math.pow(state.speed / FLIGHT.baseSpeed, 0.6);

  state.bank += (roll * FLIGHT.maxBank - state.bank) * Math.min(1, dt * 5);
  state.vx = (Math.sin(state.bank) / Math.sin(FLIGHT.maxBank)) * FLIGHT.lateral * factor;
  state.vy += (pitch * FLIGHT.climb - state.vy) * Math.min(1, dt * 4);
  state.pitch = Math.atan2(state.vy, state.speed);

  state.d += state.speed * dt;
  state.x += state.vx * dt;
  state.y += state.vy * dt;

  // El corredor: lejos del eje, el viento empuja de vuelta.
  const off = state.x - pathX(state.d, phases);
  if (Math.abs(off) > FLIGHT.corridor) {
    state.x -= (off - Math.sign(off) * FLIGHT.corridor) * Math.min(1, dt * 4);
  }
  if (state.y > FLIGHT.ceiling) {
    state.y = FLIGHT.ceiling;
    state.vy = Math.min(0, state.vy);
  }

  const ground = groundHeight(state.x, state.d, phases);
  state.shield = Math.max(0, state.shield - dt);
  if (state.y < ground + 1) {
    if (demo || state.shield > 0) {
      state.y = ground + 1;
      state.vy = Math.max(state.vy, 4);
    } else {
      state.lives -= 1;
      state.combo = 0;
      state.shield = FLIGHT.shieldSeconds;
      state.y = ground + 9;
      state.vy = 10;
      state.speed *= 0.6;
      state.boost = 0;
      events |= FLIGHT_EVENT.crash;
    }
  }

  // Aros cruzados en este paso.
  while (ringAt(state.next, phases, ring).d <= state.d) {
    state.next += 1;
    if (demo) continue;
    if (Math.hypot(state.x - ring.x, state.y - ring.y) <= ring.radius) {
      state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.rings += 1;
      state.points += FLIGHT.ringPoints * comboMultiplier(state.combo) * (ring.gold ? 3 : 1);
      state.fuel = Math.min(1, state.fuel + (ring.gold ? FLIGHT.goldFuel : FLIGHT.ringFuel));
      state.boost = ring.gold ? FLIGHT.goldBoostSeconds : FLIGHT.boostSeconds;
      events |= ring.gold ? FLIGHT_EVENT.gold : FLIGHT_EVENT.ring;
    } else {
      state.combo = 0;
      state.missed += 1;
      events |= FLIGHT_EVENT.miss;
    }
  }

  if (!demo) {
    state.fuel -= dt / FLIGHT.fuelSeconds;
    if (state.fuel <= 0 || state.lives <= 0) {
      state.fuel = Math.max(0, state.fuel);
      state.over = true;
      events |= FLIGHT_EVENT.over;
    }
  }
  return events;
}

const pilotRing: Ring = { x: 0, y: 0, d: 0, radius: 0, gold: false };

/**
 * Piloto automático: los controles que llevan el avión al próximo aro. Lo usa el fondo de
 * los carteles (y los tests, para comprobar que el recorrido se puede volar).
 */
export function autopilot(state: FlightState, out: { roll: number; pitch: number }): void {
  ringAt(state.next, state.phases, pilotRing);
  // Mira el suelo que viene (hasta un segundo y medio adelante) para no llevárselo puesto.
  let ground = 0;
  for (let ahead = 0; ahead <= 1.5; ahead += 0.25) {
    ground = Math.max(ground, groundHeight(state.x, state.d + state.speed * ahead, state.phases));
  }
  const wantY = Math.max(pilotRing.y, ground + 6);
  out.roll = Math.max(-1, Math.min(1, (pilotRing.x - state.x) / 10));
  out.pitch = Math.max(-1, Math.min(1, (wantY - state.y) / 5));
}
