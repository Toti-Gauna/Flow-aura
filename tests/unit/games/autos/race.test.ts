import { describe, expect, it } from "vitest";

import {
  autodrive,
  centerSlope,
  centerX,
  createRace,
  cruiseSpeed,
  curvature,
  kmh,
  laneX,
  RACE,
  RACE_EVENT,
  raceScore,
  resetRace,
  ROAD,
  stepRace,
  type RaceState,
} from "@/lib/games/autos/race";

const DT = 1 / 60;

function drive(
  state: RaceState,
  seconds: number,
  steer: (state: RaceState) => number,
  boost = false,
) {
  let events = 0;
  for (let i = 0; i < seconds * 60 && !state.over; i++) {
    events |= stepRace(state, steer(state), boost, DT);
  }
  return events;
}

describe("Autos: la ruta", () => {
  it("cuatro carriles centrados", () => {
    expect(laneX(0)).toBeCloseTo(-5.4);
    expect(laneX(3)).toBeCloseTo(5.4);
    expect(laneX(1) + laneX(2)).toBeCloseTo(0);
    expect(Math.abs(laneX(3)) + ROAD.carHalfWidth).toBeLessThan(ROAD.half);
  });

  it("la pendiente y la curvatura son las derivadas del eje", () => {
    const { phases } = createRace(5);
    const h = 0.01;
    for (const s of [0, 137, 950, 4200]) {
      const slope = (centerX(s + h, phases) - centerX(s - h, phases)) / (2 * h);
      expect(centerSlope(s, phases)).toBeCloseTo(slope, 4);
      const curve = (centerSlope(s + h, phases) - centerSlope(s - h, phases)) / (2 * h);
      expect(curvature(s, phases)).toBeCloseTo(curve, 5);
    }
  });

  it("la misma semilla da la misma carrera", () => {
    const a = createRace(3);
    const b = createRace(3);
    drive(a, 20, () => 0.2);
    drive(b, 20, () => 0.2);
    expect(a.s).toBe(b.s);
    expect(a.cars).toEqual(b.cars);
    const c = createRace(4);
    drive(c, 20, () => 0.2);
    expect(c.cars).not.toEqual(a.cars);
  });
});

describe("Autos: la carrera", () => {
  it("acelera sola hasta el crucero, que sube con la distancia", () => {
    const state = createRace(1);
    drive(state, 6, autodrive);
    expect(state.speed).toBeGreaterThan(RACE.baseSpeed - 1);
    expect(cruiseSpeed(0)).toBe(RACE.baseSpeed);
    expect(cruiseSpeed(1e6)).toBe(RACE.baseSpeed + RACE.extraSpeed);
    expect(kmh(RACE.baseSpeed)).toBe(108);
  });

  it("el volante mueve el auto y el guardarraíl lo frena sin sacarlo de la ruta", () => {
    const state = createRace(2);
    state.cars.forEach((car) => (car.active = false));
    state.nextSpawn = 1e9;
    const before = state.x;
    drive(state, 0.4, () => 1);
    expect(state.x).toBeGreaterThan(before);
    const events = drive(state, 3, () => 1);
    expect(events & RACE_EVENT.rail).toBeTruthy();
    expect(state.onRail).toBe(true);
    expect(state.x).toBeLessThanOrEqual(ROAD.half - ROAD.carHalfWidth);
    expect(state.lives).toBe(RACE.lives);
    drive(state, 1, () => -1);
    expect(state.onRail).toBe(false);
  });

  it("en las curvas el auto se va para afuera si no se corrige", () => {
    const state = createRace(2);
    state.nextSpawn = 1e9;
    state.x = 0;
    let s = 0;
    // Busca un tramo con curva marcada.
    while (Math.abs(curvature(s, state.phases)) < 0.0015) s += 5;
    state.s = s;
    state.speed = 55;
    const sign = Math.sign(curvature(s, state.phases));
    drive(state, 0.5, () => 0);
    expect(Math.sign(state.x)).toBe(-sign);
  });

  it("el tránsito nunca cierra todos los carriles y va más lento que el crucero", () => {
    const state = createRace(8);
    for (let i = 0; i < 60 * 120; i++) {
      stepRace(state, autodrive(state), false, DT, true);
      if (i % 30) continue;
      const active = state.cars.filter((car) => car.active);
      expect(active.length).toBeGreaterThan(0);
      for (const car of active) {
        expect(car.speed).toBeLessThan(RACE.baseSpeed - 4);
        // Cerca de cada auto, a lo sumo otros dos: siempre queda un carril libre.
        const near = active.filter((other) => Math.abs(other.s - car.s) < 8);
        expect(near.length).toBeLessThanOrEqual(3);
        expect(new Set(near.map((other) => other.lane)).size).toBe(near.length);
      }
    }
    expect(state.s).toBeGreaterThan(3000);
  });

  it("chocar cuesta una vida, frena y protege un momento; sin vidas, termina", () => {
    const state = createRace(4);
    // Derecho por su carril hasta dar con alguien.
    const events = drive(state, 60, () => 0);
    expect(events & RACE_EVENT.crash).toBeTruthy();
    expect(state.lives).toBeLessThan(RACE.lives);
    const fresh = createRace(4);
    let crash = 0;
    while (!(crash & RACE_EVENT.crash)) crash = stepRace(fresh, 0, false, DT);
    expect(fresh.lives).toBe(RACE.lives - 1);
    expect(fresh.shield).toBeGreaterThan(1.5);
    expect(fresh.speed).toBeLessThan(RACE.baseSpeed * 0.5);
    expect(fresh.crashS).toBeGreaterThan(0);
    fresh.lives = 1;
    fresh.shield = 0;
    let end = 0;
    for (let i = 0; i < 60 * 120 && !fresh.over; i++) end |= stepRace(fresh, 0, false, DT);
    expect(fresh.over).toBe(true);
    expect(end & RACE_EVENT.over).toBeTruthy();
    expect(stepRace(fresh, 0, false, DT)).toBe(0);
  });

  it("pasar finito da bono, combo y nitro", () => {
    const state = createRace(6);
    state.cars.forEach((car) => (car.active = false));
    state.nextSpawn = 1e9;
    state.speed = 30;
    // Medio metro corrido hacia el auto de al lado: pasa finito.
    const line = laneX(2) - 0.5;
    state.x = line;
    state.nitro = 0.2;
    const car = state.cars[0]!;
    Object.assign(car, {
      active: true,
      lane: 1,
      x: laneX(1),
      s: state.s + 30,
      speed: 18,
      passed: false,
    });
    // Se mantiene en su carril (las curvas lo empujan).
    const hold = () => Math.max(-1, Math.min(1, (line - state.x) * 2));
    let events = 0;
    for (let i = 0; i < 60 * 6; i++) events |= stepRace(state, hold(), false, DT);
    expect(events & RACE_EVENT.near).toBeTruthy();
    expect(state.bonus).toBe(RACE.nearMissPoints);
    expect(state.combo).toBe(1);
    expect(state.nitro).toBeGreaterThan(0.37);
    expect(raceScore(state)).toBeGreaterThan(RACE.nearMissPoints);
    // Lejos (dos carriles) no cuenta.
    const far = state.cars[1]!;
    Object.assign(far, {
      active: true,
      lane: 0,
      x: laneX(0),
      s: state.s + 30,
      speed: 18,
      passed: false,
    });
    for (let i = 0; i < 60 * 5; i++) stepRace(state, hold(), false, DT);
    expect(state.nearMisses).toBe(1);
    // El combo se corta si pasa mucho tiempo.
    for (let i = 0; i < 60 * 8; i++) stepRace(state, 0, false, DT);
    expect(state.combo).toBe(0);
  });

  it("el nitro acelera, se gasta y se recarga", () => {
    const state = createRace(7);
    state.cars.forEach((car) => (car.active = false));
    state.nextSpawn = 1e9;
    state.nitro = 1;
    drive(state, 3, () => 0);
    const cruise = state.speed;
    let events = 0;
    for (let i = 0; i < 60 * 2; i++) events |= stepRace(state, 0, true, DT);
    expect(events & RACE_EVENT.nitro).toBeTruthy();
    expect(state.speed).toBeGreaterThan(cruise * 1.2);
    expect(state.nitro).toBeLessThan(0.6);
    for (let i = 0; i < 60 * 4; i++) stepRace(state, 0, true, DT);
    expect(state.nitroOn).toBe(false);
    const empty = state.nitro;
    for (let i = 0; i < 60 * 3; i++) stepRace(state, 0, false, DT);
    expect(state.nitro).toBeGreaterThan(empty);
  });

  it("manejando bien se llega lejos; reiniciar deja todo como al principio", () => {
    const state = createRace(12);
    drive(state, 90, autodrive);
    expect(state.lives).toBeGreaterThanOrEqual(2);
    expect(state.s).toBeGreaterThan(2500);
    resetRace(state, 12);
    expect(state.s).toBe(0);
    expect(state.lives).toBe(RACE.lives);
    expect(state.cars.every((car) => !car.active)).toBe(true);
  });
});
