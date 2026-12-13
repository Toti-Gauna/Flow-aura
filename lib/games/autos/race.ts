/**
 * Autos: la lógica pura del juego (sin three.js ni DOM). Una autopista nocturna sin fin, de
 * cuatro carriles, con curvas y tránsito para pasar. Todo sale de una semilla.
 *
 * Coordenadas de ruta: `s` es la distancia recorrida (m) y `x` el desvío lateral desde el
 * eje de la autopista (m, positivo a la derecha). `centerX(s)` dice dónde está ese eje en
 * el mundo: la escena dibuja cada cosa en `centerX(s) + x`.
 * `stepRace()` muta el estado y no crea objetos: se llama en cada cuadro.
 */

export const ROAD = {
  lanes: 4,
  laneWidth: 3.6,
  /** Media calzada (m). */
  half: 7.2,
  /** Medio ancho y medio largo de un auto (m). */
  carHalfWidth: 0.95,
  carHalfLength: 2.15,
} as const;

export const RACE = {
  /** Velocidad de crucero al arrancar y lo que suma con la distancia (m/s). */
  baseSpeed: 30,
  extraSpeed: 34,
  rampDistance: 8500,
  nitroFactor: 1.32,
  /** Segundos que dura un tanque de nitro, y lo que tarda en recargarse solo. */
  nitroSeconds: 3.6,
  nitroRecharge: 16,
  nearMissNitro: 0.18,
  /** Distancia lateral (m) hasta la que pasar un auto cuenta como "finito". */
  nearMiss: 3.3,
  nearMissPoints: 100,
  maxCombo: 5,
  /** Segundos sin pasar finito tras los que el combo se corta. */
  comboSeconds: 7,
  lives: 3,
  shieldSeconds: 2,
  pool: 12,
  /** Hasta dónde adelante se genera tránsito, y cuándo se descarta el que quedó atrás. */
  spawnAhead: 340,
  despawnBehind: 45,
} as const;

export const RACE_EVENT = { near: 1, crash: 2, over: 4, rail: 8, nitro: 16 } as const;

export interface TrafficCar {
  active: boolean;
  lane: number;
  x: number;
  s: number;
  speed: number;
  /** Índice de color (lo interpreta la escena). */
  tint: number;
  passed: boolean;
}

export interface RaceState {
  seed: number;
  phases: Float32Array;
  rng: number;
  time: number;
  s: number;
  x: number;
  vx: number;
  speed: number;
  nitro: number;
  nitroOn: boolean;
  lives: number;
  bonus: number;
  combo: number;
  comboTimer: number;
  nearMisses: number;
  topSpeed: number;
  shield: number;
  onRail: boolean;
  over: boolean;
  cars: TrafficCar[];
  nextSpawn: number;
  lastLane: number;
  beforeLastLane: number;
  /** Dónde fue el último choque (para la chispa de la escena). */
  crashX: number;
  crashS: number;
}

/** Centro del carril `lane` (0 = izquierda). */
export function laneX(lane: number): number {
  return (lane - (ROAD.lanes - 1) / 2) * ROAD.laneWidth;
}

function hashPhase(index: number, seed: number): number {
  let h = Math.imul((index + 1) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed | 0, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 13;
  return ((h >>> 0) / 4294967296) * Math.PI * 2;
}

export function racePhases(seed: number): Float32Array {
  const phases = new Float32Array(4);
  for (let i = 0; i < phases.length; i++) phases[i] = hashPhase(i, seed);
  return phases;
}

const A1 = 60;
const F1 = 0.0031;
const A2 = 24;
const F2 = 0.0083;

/** Dónde está el eje de la autopista en el mundo, a la distancia `s`. */
export function centerX(s: number, phases: Float32Array): number {
  return A1 * Math.sin(s * F1 + phases[0]!) + A2 * Math.sin(s * F2 + phases[1]!);
}

/** Pendiente del eje (para orientar autos y postes). */
export function centerSlope(s: number, phases: Float32Array): number {
  return A1 * F1 * Math.cos(s * F1 + phases[0]!) + A2 * F2 * Math.cos(s * F2 + phases[1]!);
}

/** Curvatura (1/m): positiva cuando la ruta dobla a la derecha. */
export function curvature(s: number, phases: Float32Array): number {
  return -(
    A1 * F1 * F1 * Math.sin(s * F1 + phases[0]!) +
    A2 * F2 * F2 * Math.sin(s * F2 + phases[1]!)
  );
}

/** Azar determinista guardado en el estado (mulberry32). */
function random(state: RaceState): number {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createRace(seed: number): RaceState {
  return {
    seed,
    phases: racePhases(seed),
    rng: (seed * 2654435761) >>> 0,
    time: 0,
    s: 0,
    x: laneX(2),
    vx: 0,
    speed: RACE.baseSpeed * 0.6,
    nitro: 0.5,
    nitroOn: false,
    lives: RACE.lives,
    bonus: 0,
    combo: 0,
    comboTimer: 0,
    nearMisses: 0,
    topSpeed: 0,
    shield: 0,
    onRail: false,
    over: false,
    cars: Array.from({ length: RACE.pool }, () => ({
      active: false,
      lane: 0,
      x: 0,
      s: 0,
      speed: 0,
      tint: 0,
      passed: false,
    })),
    nextSpawn: 90,
    lastLane: -1,
    beforeLastLane: -1,
    crashX: 0,
    crashS: 0,
  };
}

export function resetRace(state: RaceState, seed: number): RaceState {
  return Object.assign(state, createRace(seed));
}

/** Puntaje que se muestra: la distancia más los bonos por pasar finito. */
export function raceScore(state: RaceState): number {
  return Math.floor(state.s * 0.5 + state.bonus);
}

/** Velocidad para el velocímetro (km/h). */
export function kmh(speed: number): number {
  return Math.round(speed * 3.6);
}

/** Velocidad de crucero a esa distancia (sin nitro). */
export function cruiseSpeed(s: number): number {
  return RACE.baseSpeed + RACE.extraSpeed * Math.min(1, s / RACE.rampDistance);
}

function spawn(state: RaceState): void {
  const level = Math.min(1, state.s / RACE.rampDistance);
  const wanted = 5 + Math.round(level * 5);
  let active = 0;
  for (const car of state.cars) if (car.active) active++;
  while (active < wanted && state.nextSpawn < state.s + RACE.spawnAhead) {
    const car = state.cars.find((item) => !item.active);
    if (!car) return;
    // Nunca en el carril de los dos anteriores: siempre queda un hueco para pasar.
    let lane = Math.floor(random(state) * ROAD.lanes);
    while (lane === state.lastLane || lane === state.beforeLastLane) {
      lane = (lane + 1) % ROAD.lanes;
    }
    state.beforeLastLane = state.lastLane;
    state.lastLane = lane;
    car.active = true;
    car.lane = lane;
    car.x = laneX(lane);
    car.s = Math.max(state.nextSpawn, state.s + 120);
    car.speed = 16 + random(state) * 9;
    car.tint = Math.floor(random(state) * 6);
    car.passed = false;
    active++;
    state.nextSpawn = car.s + 30 + random(state) * (46 - level * 22);
  }
}

/**
 * Avanza la carrera `dt` segundos. `steer` −1..1, `boost` pide nitro. Devuelve los eventos
 * del paso (`RACE_EVENT`, combinados con |). Con `demo` maneja sola por el fondo de los
 * carteles: no choca ni suma.
 */
export function stepRace(
  state: RaceState,
  steer: number,
  boost: boolean,
  dt: number,
  demo = false,
): number {
  if (state.over || dt <= 0) return 0;
  let events = 0;
  state.time += dt;
  state.shield = Math.max(0, state.shield - dt);

  // Nitro: arranca con algo de carga y sigue mientras se pida y quede.
  const wasOn = state.nitroOn;
  state.nitroOn = boost && !demo && (wasOn ? state.nitro > 0 : state.nitro > 0.12);
  if (state.nitroOn) {
    state.nitro = Math.max(0, state.nitro - dt / RACE.nitroSeconds);
    if (!wasOn) events |= RACE_EVENT.nitro;
  } else {
    state.nitro = Math.min(1, state.nitro + dt / RACE.nitroRecharge);
  }

  const target = cruiseSpeed(state.s) * (state.nitroOn ? RACE.nitroFactor : 1);
  if (state.speed < target) {
    state.speed = Math.min(target, state.speed + (state.nitroOn ? 16 : 9) * dt);
  } else {
    state.speed = Math.max(target, state.speed - 10 * dt);
  }
  state.topSpeed = Math.max(state.topSpeed, state.speed);

  // Volante: más rápido, más agarre lateral; en las curvas el auto se va para afuera.
  const reach = 11 + state.speed * 0.11;
  state.vx += (steer * reach - state.vx) * Math.min(1, dt * 7);
  const drift = demo ? 0 : curvature(state.s, state.phases) * state.speed * state.speed * 0.35;
  state.x += (state.vx - drift) * dt;
  state.s += state.speed * dt;

  const limit = ROAD.half - ROAD.carHalfWidth - 0.15;
  if (Math.abs(state.x) > limit) {
    state.x = Math.sign(state.x) * limit;
    if (!state.onRail && !demo) events |= RACE_EVENT.rail;
    state.onRail = true;
    state.vx = 0;
    if (!demo) state.speed = Math.max(12, state.speed * (1 - 0.9 * dt));
  } else {
    state.onRail = false;
  }

  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  for (const car of state.cars) {
    if (!car.active) continue;
    // No se enciman: el que alcanza a otro en su carril copia su velocidad.
    for (const other of state.cars) {
      if (other === car || !other.active || other.lane !== car.lane) continue;
      const gap = other.s - car.s;
      if (gap > 0 && gap < 11 && car.speed > other.speed) car.speed = other.speed;
    }
    car.s += car.speed * dt;
    const ds = car.s - state.s;
    if (ds < -RACE.despawnBehind) {
      car.active = false;
      continue;
    }
    const dx = Math.abs(car.x - state.x);
    if (
      !demo &&
      state.shield <= 0 &&
      Math.abs(ds) < ROAD.carHalfLength * 2 &&
      dx < ROAD.carHalfWidth * 2
    ) {
      car.active = false;
      state.crashX = car.x;
      state.crashS = car.s;
      state.lives -= 1;
      state.shield = RACE.shieldSeconds;
      state.speed *= 0.3;
      state.combo = 0;
      state.comboTimer = 0;
      state.nitroOn = false;
      events |= RACE_EVENT.crash;
      continue;
    }
    if (!car.passed && ds < -ROAD.carHalfLength * 2) {
      car.passed = true;
      if (!demo && state.shield <= 0 && dx < RACE.nearMiss && state.speed > car.speed + 4) {
        state.combo += 1;
        state.comboTimer = RACE.comboSeconds;
        state.nearMisses += 1;
        state.bonus += RACE.nearMissPoints * Math.min(RACE.maxCombo, state.combo);
        state.nitro = Math.min(1, state.nitro + RACE.nearMissNitro);
        events |= RACE_EVENT.near;
      }
    }
  }

  spawn(state);

  if (!demo && state.lives <= 0) {
    state.over = true;
    events |= RACE_EVENT.over;
  }
  return events;
}

/**
 * Piloto automático para el fondo de los carteles (y los tests): busca el carril más libre
 * adelante y devuelve el volante para ir hacia él.
 */
export function autodrive(state: RaceState): number {
  let bestLane = 0;
  let bestGap = -1;
  for (let lane = 0; lane < ROAD.lanes; lane++) {
    let gap = 400;
    for (const car of state.cars) {
      if (!car.active || car.lane !== lane) continue;
      const ds = car.s - state.s;
      if (ds > -8 && ds < gap) gap = ds;
    }
    // A igual hueco, el carril más cercano.
    const score = Math.min(gap, 140) - Math.abs(laneX(lane) - state.x) * 2;
    if (score > bestGap) {
      bestGap = score;
      bestLane = lane;
    }
  }
  return Math.max(-1, Math.min(1, (laneX(bestLane) - state.x) / 2.5));
}
