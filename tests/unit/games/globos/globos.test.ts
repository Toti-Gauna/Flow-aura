import { describe, expect, it } from "vitest";

import {
  BALLOON,
  createGlobos,
  GLOBOS,
  noteAt,
  noteSemitones,
  resetGlobos,
  spawnBalloon,
  spawnInterval,
  stepGlobos,
  type GlobosHand,
} from "@/lib/games/globos/globos";

const DT = 1 / 60;
const none: GlobosHand[] = [];

describe("globos: el cielo", () => {
  it("arranca con globos a la vista y es determinista", () => {
    const a = createGlobos(5);
    const b = createGlobos(5);
    const visible = a.balloons.filter((balloon) => balloon.active && balloon.y < 1);
    expect(visible.length).toBeGreaterThanOrEqual(4);
    expect(a.balloons.map((balloon) => balloon.x)).toEqual(b.balloons.map((balloon) => balloon.x));
    expect(createGlobos(6).balloons.map((balloon) => balloon.x)).not.toEqual(
      a.balloons.map((balloon) => balloon.x),
    );
  });

  it("los globos suben, se hamacan y se van por arriba sin castigo", () => {
    const state = createGlobos(2);
    const first = state.balloons.find((balloon) => balloon.active)!;
    const y = first.y;
    stepGlobos(state, none, DT);
    expect(first.y).toBeLessThan(y);
    for (let i = 0; i < 60 * 30; i++) stepGlobos(state, none, DT);
    expect(state.popped).toBe(0);
    expect(state.over).toBe(false);
    const active = state.balloons.filter((balloon) => balloon.active);
    expect(active.length).toBeGreaterThan(3);
    for (const balloon of active) {
      expect(balloon.x).toBeGreaterThan(0);
      expect(balloon.x).toBeLessThan(state.aspect);
    }
  });

  it("cada tanto sale un globo estrella y el ritmo se anima un poco", () => {
    const state = createGlobos(2);
    let stars = 0;
    for (let i = 0; i < 27; i++) {
      const balloon = spawnBalloon(state);
      if (balloon?.kind === BALLOON.star) stars++;
      if (balloon) balloon.active = false;
    }
    expect(stars).toBeGreaterThanOrEqual(2);
    expect(spawnInterval(60)).toBeLessThan(spawnInterval(0));
    expect(spawnInterval(600)).toBe(spawnInterval(60));
  });
});

describe("globos: reventar", () => {
  it("cualquier mano que toca revienta, con margen generoso", () => {
    const state = createGlobos(1);
    state.nextSpawn = 99;
    const balloon = state.balloons.find(
      (candidate) => candidate.active && candidate.kind === BALLOON.round,
    )!;
    // Justo afuera del borde del globo: igual cuenta.
    const hand = {
      x: balloon.x + balloon.r * 1.15,
      y: balloon.y - balloon.rise * DT,
      visible: true,
    };
    const count = stepGlobos(state, [{ x: 0, y: 0, visible: false }, hand], DT);
    expect(count).toBeGreaterThanOrEqual(1);
    expect(state.popped).toBeGreaterThanOrEqual(1);
    expect(state.byHand[1]).toBe(state.popped);
    expect(state.byHand[0]).toBe(0);
    expect(balloon.active).toBe(false);
    expect(state.events[0]!.hand).toBe(1);
  });

  it("una mano que no se ve no revienta nada", () => {
    const state = createGlobos(1);
    const balloon = state.balloons.find((candidate) => candidate.active)!;
    stepGlobos(state, [{ x: balloon.x, y: balloon.y, visible: false }], DT);
    expect(state.popped).toBe(0);
  });

  it("el globo estrella revienta a los vecinos", () => {
    const state = createGlobos(1);
    for (const balloon of state.balloons) balloon.active = false;
    state.nextSpawn = 99;
    const [star, near, far] = [spawnBalloon(state)!, spawnBalloon(state)!, spawnBalloon(state)!];
    star.kind = BALLOON.star;
    near.kind = far.kind = BALLOON.round;
    for (const balloon of [star, near, far]) {
      balloon.sway = 0;
      balloon.y = 0.5;
    }
    star.cx = 0.8;
    near.cx = 0.8 + GLOBOS.starRadius * 0.8;
    far.cx = 0.8 + GLOBOS.starRadius * 2.2;
    stepGlobos(state, [{ x: 0.8, y: 0.5, visible: true }], DT);
    expect(state.popped).toBe(2);
    expect(far.active).toBe(true);
  });

  it("la nota sale de la posición y siempre es de la pentatónica", () => {
    expect(noteAt(0, 2)).toBe(0);
    expect(noteAt(1.999, 2)).toBe(GLOBOS.notes - 1);
    expect(noteAt(99, 2)).toBe(GLOBOS.notes - 1);
    const pentatonic = new Set([0, 2, 4, 7, 9]);
    for (let i = 0; i < GLOBOS.notes; i++) expect(pentatonic.has(noteSemitones(i) % 12)).toBe(true);
    expect(noteSemitones(5)).toBe(12);
  });
});

describe("globos: la sesión", () => {
  it("dura 90 segundos, termina sola y nunca se pierde", () => {
    const state = createGlobos(3);
    const hand = { x: 0, y: 0.5, visible: true };
    let steps = 0;
    while (!state.over && steps < 60 * 100) {
      // Una mano que pasea de lado a lado.
      hand.x = (0.5 + 0.45 * Math.sin(state.time * 2)) * state.aspect;
      hand.y = 0.5 + 0.3 * Math.sin(state.time * 3.1);
      stepGlobos(state, [hand], DT);
      steps++;
    }
    expect(state.over).toBe(true);
    expect(state.time).toBeGreaterThanOrEqual(GLOBOS.seconds);
    expect(state.time).toBeLessThan(GLOBOS.seconds + 0.1);
    expect(state.popped).toBeGreaterThan(40);
    expect(stepGlobos(state, [hand], DT)).toBe(0);
    resetGlobos(state, 3, state.aspect);
    expect(state.popped).toBe(0);
    expect(state.left).toBe(GLOBOS.seconds);
  });
});
