import { describe, expect, it } from "vitest";

import {
  ARQUERO,
  ARQUERO_EVENT,
  arqueroDifficulty,
  ballPosition,
  coveringGlove,
  createArquero,
  flightTime,
  kick,
  kickDelay,
  savePercent,
  stepArquero,
  streakMultiplier,
  type ArqueroState,
  type Glove,
} from "@/lib/games/arquero/arquero";

const DT = 1 / 60;
const gloves: Glove[] = [
  { x: 0, y: 0, r: 0.09, visible: true },
  { x: 0, y: 0, r: 0.09, visible: true },
];
const none: Glove[] = [];

/** Juega poniendo (o no) el guante donde va a llegar la pelota. */
function play(seed: number, seconds: number, keeper: boolean) {
  const state = createArquero(seed);
  const targets: number[] = [];
  for (let i = 0; i < seconds * 60 && !state.over; i++) {
    // Un guante para cada pelota en el aire.
    let hand = 0;
    for (const ball of state.balls) {
      if (!ball.active || hand > 1) continue;
      gloves[hand]!.x = ball.tx;
      gloves[hand]!.y = ball.ty;
      hand++;
    }
    const count = stepArquero(state, keeper ? gloves : none, DT);
    for (let e = 0; e < count; e++) {
      if (state.events[e]!.type === ARQUERO_EVENT.kick) targets.push(state.events[e]!.x);
    }
  }
  return { state, targets };
}

function resolve(state: ArqueroState, gloves: Glove[]) {
  for (let i = 0; i < 600 && state.balls.some((ball) => ball.active); i++) {
    state.nextKick = 99;
    stepArquero(state, gloves, DT);
  }
}

describe("arquero: trayectoria", () => {
  it("la pelota sale chica desde la patada y llega al destino a tamaño completo", () => {
    const state = createArquero(4);
    const ball = kick(state)!;
    const view = { x: 0, y: 0, r: 0 };
    ballPosition(ball, state.aspect, view);
    expect(view.x).toBeCloseTo(ARQUERO.kickX * state.aspect);
    expect(view.y).toBeCloseTo(ARQUERO.kickY);
    expect(view.r).toBeCloseTo(ARQUERO.ballRadius / (1 + ARQUERO.depth));
    let last = view.r;
    for (let p = 0.1; p <= 1.001; p += 0.1) {
      ball.p = p;
      ballPosition(ball, state.aspect, view);
      expect(view.r).toBeGreaterThan(last);
      last = view.r;
    }
    expect(view.x).toBeCloseTo(ball.tx);
    expect(view.y).toBeCloseTo(ball.ty);
    expect(view.r).toBeCloseTo(ARQUERO.ballRadius);
  });

  it("los tiros siempre van adentro del arco", () => {
    const state = createArquero(9);
    for (let i = 0; i < 200; i++) {
      const ball = kick(state)!;
      expect(ball.tx).toBeGreaterThanOrEqual(ARQUERO.marginX * state.aspect - 1e-9);
      expect(ball.tx).toBeLessThanOrEqual((1 - ARQUERO.marginX) * state.aspect + 1e-9);
      expect(ball.ty).toBeGreaterThanOrEqual(ARQUERO.top - 1e-9);
      expect(ball.ty).toBeLessThanOrEqual(ARQUERO.bottom + 1e-9);
      ball.active = false;
    }
  });

  it("es determinista con la semilla", () => {
    expect(play(3, 30, true).targets).toEqual(play(3, 30, true).targets);
    expect(play(3, 30, true).targets).not.toEqual(play(4, 30, true).targets);
  });
});

describe("arquero: atajadas y goles", () => {
  it("el guante en el destino ataja; lejos, es gol", () => {
    const state = createArquero(1);
    const ball = kick(state)!;
    resolve(state, [{ x: ball.tx + 0.05, y: ball.ty, r: 0.09, visible: true }]);
    expect(state.saves).toBe(1);
    expect(state.score).toBe(ARQUERO.savePoints);

    const other = kick(state)!;
    resolve(state, [{ x: other.tx + 0.4, y: other.ty, r: 0.09, visible: true }]);
    expect(state.goals).toBe(1);
    expect(state.streak).toBe(0);
  });

  it("un guante que no se ve no ataja", () => {
    expect(coveringGlove([{ x: 1, y: 0.5, r: 0.1, visible: false }], 1, 0.5)).toBe(-1);
    expect(coveringGlove([{ x: 1, y: 0.5, r: 0.1, visible: true }], 1.05, 0.5)).toBe(0);
  });

  it("la racha multiplica y un gol la corta", () => {
    expect(streakMultiplier(0)).toBe(1);
    expect(streakMultiplier(ARQUERO.streakStep)).toBe(2);
    expect(streakMultiplier(999)).toBe(ARQUERO.maxMultiplier);
    const state = createArquero(2);
    for (let i = 0; i < ARQUERO.streakStep + 1; i++) {
      const ball = kick(state)!;
      resolve(state, [{ x: ball.tx, y: ball.ty, r: 0.09, visible: true }]);
    }
    expect(state.score).toBe(ARQUERO.savePoints * ARQUERO.streakStep + ARQUERO.savePoints * 2);
    expect(state.bestStreak).toBe(ARQUERO.streakStep + 1);
  });

  it("tres goles terminan el partido", () => {
    const { state } = play(5, 60, false);
    expect(state.over).toBe(true);
    expect(state.goals).toBe(ARQUERO.goals);
    expect(state.score).toBe(0);
    expect(savePercent(state)).toBe(0);
  });

  it("un arquero perfecto no pierde y cada vez le patean más rápido", () => {
    const { state } = play(5, 60, true);
    expect(state.over).toBe(false);
    expect(state.goals).toBe(0);
    expect(state.saves).toBeGreaterThan(25);
    expect(savePercent(state)).toBe(100);
    expect(arqueroDifficulty(0)).toBe(0);
    expect(arqueroDifficulty(100)).toBe(1);
    expect(flightTime(1)).toBeLessThan(flightTime(0));
    expect(kickDelay(1)).toBeLessThan(kickDelay(0));
    expect(flightTime(1)).toBeGreaterThan(0.6);
  });
});
