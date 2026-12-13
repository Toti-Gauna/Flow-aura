import { describe, expect, it } from "vitest";

import {
  bombChance,
  createSable,
  launchOrb,
  ORB,
  SABLE,
  SABLE_EVENT,
  sableAccuracy,
  sableDifficulty,
  segmentHitsCircle,
  stepSable,
  waveInterval,
  type Blade,
  type SableState,
} from "@/lib/games/sable/sable";

const DT = 1 / 60;
const idle: Blade[] = [];

const blade = (px: number, py: number, x: number, y: number, speed = 3): Blade => ({
  px,
  py,
  x,
  y,
  speed,
  visible: true,
});

/** Deja un aura quieta en (x, y) para probar cortes sin depender del lanzamiento. */
function place(state: SableState, x: number, y: number, kind: number = ORB.aura) {
  const orb = launchOrb(state, kind as 0)!;
  orb.x = x;
  orb.y = y;
  orb.vx = 0;
  orb.vy = 0;
  orb.seen = true;
  return orb;
}

function simulate(seed: number, seconds: number, mode: "classic" | "arcade" = "classic") {
  const state = createSable(seed, mode);
  const trace: number[] = [];
  for (let i = 0; i < seconds * 60 && !state.over; i++) {
    stepSable(state, idle, DT);
    if (i % 30 === 0) trace.push(state.orbs.filter((orb) => orb.active).length);
  }
  return { state, trace };
}

describe("sable: geometría", () => {
  it("el trazo corta si pasa por el círculo y no si pasa lejos", () => {
    expect(segmentHitsCircle(0, 0, 1, 0, 0.5, 0.05, 0.1)).toBe(true);
    expect(segmentHitsCircle(0, 0, 1, 0, 0.5, 0.2, 0.1)).toBe(false);
    // Un trazo corto que no llega.
    expect(segmentHitsCircle(0, 0, 0.2, 0, 0.5, 0, 0.1)).toBe(false);
    // Sin movimiento, cuenta el punto.
    expect(segmentHitsCircle(0.5, 0, 0.5, 0, 0.5, 0.05, 0.1)).toBe(true);
  });
});

describe("sable: tandas", () => {
  it("es determinista con la misma semilla y distinta con otra", () => {
    expect(simulate(7, 20).trace).toEqual(simulate(7, 20).trace);
    expect(simulate(7, 20).trace).not.toEqual(simulate(8, 20).trace);
  });

  it("las auras suben a la vista y nunca se pasan del techo", () => {
    const state = createSable(3);
    let top = 1;
    let launched = false;
    for (let i = 0; i < 60 * 12; i++) {
      stepSable(state, idle, DT);
      state.lives = SABLE.lives;
      state.over = false;
      for (const orb of state.orbs) {
        if (!orb.active) continue;
        launched = true;
        top = Math.min(top, orb.y);
        expect(orb.x).toBeGreaterThan(-0.2);
        expect(orb.x).toBeLessThan(state.aspect + 0.2);
      }
    }
    expect(launched).toBe(true);
    expect(top).toBeGreaterThan(0.05);
    expect(top).toBeLessThan(0.5);
  });

  it("la dificultad sube con el tiempo: tandas más seguidas y más bombas", () => {
    expect(sableDifficulty(0)).toBe(0);
    expect(sableDifficulty(40)).toBeGreaterThan(sableDifficulty(10));
    expect(sableDifficulty(500)).toBe(1);
    expect(sableDifficulty(0, "arcade")).toBeGreaterThan(0);
    expect(waveInterval(1)).toBeLessThan(waveInterval(0));
    expect(bombChance(2, 0)).toBe(0);
    expect(bombChance(60, 0.8)).toBeGreaterThan(bombChance(10, 0.1));
  });
});

describe("sable: cortes", () => {
  it("una mano rápida corta y suma; una lenta no", () => {
    const state = createSable(1);
    place(state, 0.8, 0.5);
    stepSable(state, [blade(0.5, 0.5, 1.1, 0.5, SABLE.bladeSpeed * 0.5)], DT);
    expect(state.sliced).toBe(0);
    const events = stepSable(state, [blade(0.5, 0.5, 1.1, 0.5)], DT);
    expect(state.sliced).toBe(1);
    expect(state.score).toBe(SABLE.points);
    expect(events).toBeGreaterThan(0);
    const slice = state.events.slice(0, events).find((event) => event.type === SABLE_EVENT.slice)!;
    expect(slice.value).toBe(SABLE.points);
    expect(slice.angle).toBeCloseTo(0);
  });

  it("varias auras en un tajo valen cada vez más y dan bonus de combo", () => {
    const state = createSable(1);
    place(state, 0.6, 0.5);
    place(state, 0.9, 0.5);
    place(state, 1.2, 0.5);
    stepSable(state, [blade(0.3, 0.5, 1.5, 0.5)], DT);
    expect(state.sliced).toBe(3);
    const base = 3 * SABLE.points + SABLE.chainStep * (0 + 1 + 2);
    expect(state.score).toBe(base);
    expect(state.bestCombo).toBe(3);
    // Al cerrarse la ventana del tajo llega el bonus.
    let combo = 0;
    for (let i = 0; i < 40; i++) {
      const count = stepSable(state, idle, DT);
      for (let e = 0; e < count; e++) {
        if (state.events[e]!.type === SABLE_EVENT.combo) combo = state.events[e]!.value;
      }
    }
    expect(combo).toBe(3 * SABLE.comboBonus);
    expect(state.score).toBe(base + combo);
  });

  it("el aura dorada vale más", () => {
    const state = createSable(1);
    place(state, 0.8, 0.5, ORB.gold);
    stepSable(state, [blade(0.5, 0.5, 1.1, 0.5)], DT);
    expect(state.score).toBe(SABLE.goldPoints);
  });

  it("cortar una bomba cuesta una vida en clásico y puntos en arcade", () => {
    const classic = createSable(1);
    place(classic, 0.8, 0.5, ORB.bomb);
    stepSable(classic, [blade(0.5, 0.5, 1.1, 0.5)], DT);
    expect(classic.lives).toBe(SABLE.lives - 1);
    expect(classic.bombs).toBe(1);
    expect(classic.sliced).toBe(0);

    const arcade = createSable(1, "arcade");
    arcade.score = 250;
    place(arcade, 0.8, 0.5, ORB.bomb);
    stepSable(arcade, [blade(0.5, 0.5, 1.1, 0.5)], DT);
    expect(arcade.lives).toBe(SABLE.lives);
    expect(arcade.score).toBe(250 - SABLE.bombPenalty);
  });

  it("tres bombas terminan la partida clásica", () => {
    const state = createSable(1);
    for (let i = 0; i < 3; i++) {
      place(state, 0.8, 0.5, ORB.bomb);
      stepSable(state, [blade(0.5, 0.5, 1.1, 0.5)], DT);
    }
    expect(state.over).toBe(true);
    expect(stepSable(state, idle, DT)).toBe(0);
  });
});

describe("sable: caídas y modos", () => {
  it("en clásico, un aura que cae sin cortar cuesta una vida; una bomba no", () => {
    const state = createSable(1);
    state.nextWave = 99;
    const orb = place(state, 0.8, 0.99);
    orb.vy = 1;
    const bomb = place(state, 1.2, 0.99, ORB.bomb);
    bomb.vy = 1;
    for (let i = 0; i < 30; i++) stepSable(state, idle, DT);
    expect(state.dropped).toBe(1);
    expect(state.lives).toBe(SABLE.lives - 1);
  });

  it("sin jugar, la partida clásica se pierde sola", () => {
    const { state } = simulate(5, 60);
    expect(state.over).toBe(true);
    expect(state.lives).toBe(0);
    expect(sableAccuracy(state)).toBe(0);
  });

  it("arcade dura 60 segundos y no quita vidas", () => {
    const { state } = simulate(5, 70, "arcade");
    expect(state.over).toBe(true);
    expect(state.time).toBeGreaterThanOrEqual(SABLE.arcadeSeconds);
    expect(state.time).toBeLessThan(SABLE.arcadeSeconds + 0.1);
    expect(state.lives).toBe(SABLE.lives);
    expect(state.dropped).toBeGreaterThan(10);
  });

  it("la precisión es cortadas sobre resueltas", () => {
    const state = createSable(1);
    state.sliced = 3;
    state.dropped = 1;
    expect(sableAccuracy(state)).toBe(75);
  });
});
