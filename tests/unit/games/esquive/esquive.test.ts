import { describe, expect, it } from "vitest";

import {
  collides,
  createEsquive,
  ESQUIVE,
  ESQUIVE_EVENT,
  esquiveSpeed,
  gapHalf,
  nearestWall,
  resetEsquive,
  spawnWall,
  stepEsquive,
  streakMultiplier,
  WALL,
  wallInterval,
  type EsquiveState,
} from "@/lib/games/esquive/esquive";

const DT = 1 / 60;

/** Un piloto que va hacia el hueco de la pared más cercana y se agacha bajo las vigas. */
function pilot(state: EsquiveState): { lean: number; duck: number } {
  const wall = nearestWall(state);
  if (!wall) return { lean: state.px / ESQUIVE.range, duck: 0 };
  if (wall.kind === WALL.beam) return { lean: state.px / ESQUIVE.range, duck: 1 };
  const want = wall.shard ? wall.shardX : wall.gapX;
  return { lean: Math.max(-1, Math.min(1, want / ESQUIVE.range)), duck: 0 };
}

function run(seed: number, seconds: number, auto: boolean) {
  const state = createEsquive(seed);
  const gaps: number[] = [];
  let seen = 0;
  for (let i = 0; i < seconds * 60 && !state.over; i++) {
    const { lean, duck } = auto ? pilot(state) : { lean: 0, duck: 0 };
    stepEsquive(state, lean, duck, DT);
    const active = state.walls.filter((wall) => wall.active).length;
    if (active > seen) gaps.push(state.lastGap);
    seen = active;
  }
  return { state, gaps };
}

describe("esquive: paredes", () => {
  it("es determinista con la semilla", () => {
    expect(run(11, 30, true).gaps).toEqual(run(11, 30, true).gaps);
    expect(run(11, 30, true).gaps).not.toEqual(run(12, 30, true).gaps);
  });

  it("el hueco siempre queda dentro del túnel y alcanza para el cuerpo", () => {
    const state = createEsquive(3);
    for (let i = 0; i < 300; i++) {
      state.time = i;
      const wall = spawnWall(state)!;
      expect(Math.abs(wall.gapX) + wall.gapHalf - ESQUIVE.body).toBeLessThanOrEqual(
        ESQUIVE.range + 1e-9,
      );
      expect(wall.gapHalf).toBeGreaterThan(ESQUIVE.body * 2);
      if (wall.shard) expect(collides(wall, wall.shardX, false)).toBe(false);
      wall.active = false;
    }
  });

  it("cada vez más rápido, más seguido y más angosto", () => {
    expect(esquiveSpeed(90)).toBeGreaterThan(esquiveSpeed(0));
    expect(esquiveSpeed(900)).toBe(esquiveSpeed(90));
    expect(wallInterval(1)).toBeLessThan(wallInterval(0));
    expect(gapHalf(1)).toBeLessThan(gapHalf(0));
  });
});

describe("esquive: choques", () => {
  it("por el hueco se pasa; por la pared, no", () => {
    const wall = {
      active: true,
      kind: WALL.gap,
      z: 0,
      gapX: 0.3,
      gapHalf: 0.3,
      shard: false,
      shardX: 0,
    };
    expect(collides(wall, 0.3, false)).toBe(false);
    expect(collides(wall, 0.3 + 0.3 - ESQUIVE.body - 0.01, false)).toBe(false);
    expect(collides(wall, -0.4, false)).toBe(true);
    expect(collides(wall, 0.3, true)).toBe(false);
  });

  it("bajo la viga hay que agacharse", () => {
    const beam = {
      active: true,
      kind: WALL.beam,
      z: 0,
      gapX: 0,
      gapHalf: 0.3,
      shard: false,
      shardX: 0,
    };
    expect(collides(beam, 0, false)).toBe(true);
    expect(collides(beam, 0.8, true)).toBe(false);
  });

  it("quieto en el medio se pierden las tres vidas", () => {
    const state = createEsquive(4);
    // Paredes siempre lejos del medio.
    for (let i = 0; i < 60 * 60 && !state.over; i++) {
      stepEsquive(state, 0, 0, DT);
      for (const wall of state.walls) {
        if (wall.active && wall.kind === WALL.gap) wall.gapX = 0.6;
      }
    }
    expect(state.over).toBe(true);
    expect(state.lives).toBe(0);
    expect(state.hits).toBe(ESQUIVE.lives);
  });

  it("después de un choque hay un momento sin daño", () => {
    const state = createEsquive(4);
    state.nextWall = 99;
    for (let i = 0; i < 2; i++) {
      const wall = spawnWall(state)!;
      wall.kind = WALL.gap;
      wall.gapX = 0.6;
      wall.gapHalf = 0.2;
      wall.z = 0.01 + i * 0.02;
    }
    for (let i = 0; i < 20; i++) stepEsquive(state, 0, 0, DT);
    expect(state.hits).toBe(1);
    expect(state.lives).toBe(ESQUIVE.lives - 1);
  });
});

describe("esquive: puntaje", () => {
  it("un buen piloto pasa todo, junta esquirlas y sube la racha", () => {
    const { state } = run(21, 60, true);
    expect(state.over).toBe(false);
    expect(state.hits).toBe(0);
    expect(state.passed).toBeGreaterThan(30);
    expect(state.shards).toBeGreaterThan(8);
    expect(state.bestStreak).toBe(state.passed);
    expect(state.score).toBeGreaterThan(state.passed * ESQUIVE.wallPoints);
  });

  it("pasar suma, la esquirla suma más y hay eventos", () => {
    const state = createEsquive(1);
    state.nextWall = 99;
    const wall = spawnWall(state)!;
    wall.kind = WALL.gap;
    wall.gapX = 0;
    wall.gapHalf = 0.4;
    wall.shard = true;
    wall.shardX = 0.05;
    wall.z = 0.001;
    const count = stepEsquive(state, 0, 0, DT);
    expect(state.events.slice(0, count)).toEqual([ESQUIVE_EVENT.pass, ESQUIVE_EVENT.shard]);
    expect(state.score).toBe(ESQUIVE.wallPoints + ESQUIVE.shardPoints);
    expect(streakMultiplier(ESQUIVE.streakStep)).toBe(2);
    expect(streakMultiplier(999)).toBe(ESQUIVE.maxMultiplier);
  });

  it("`resetEsquive` deja todo como nuevo", () => {
    const { state } = run(5, 20, false);
    resetEsquive(state, 5);
    expect(state.score).toBe(0);
    expect(state.lives).toBe(ESQUIVE.lives);
    expect(state.over).toBe(false);
    expect(state.walls.every((wall) => !wall.active)).toBe(true);
  });
});
