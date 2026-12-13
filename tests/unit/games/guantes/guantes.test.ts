import { describe, expect, it } from "vitest";

import {
  BLOW,
  comboMultiplier,
  createGuantes,
  dodges,
  energyMeter,
  GUANTES,
  GUANTES_EVENT,
  guantesDifficulty,
  isPunch,
  lightPad,
  padInterval,
  padLife,
  punchAccuracy,
  resetGuantes,
  stepGuantes,
  type Fist,
  type GuantesState,
} from "@/lib/games/guantes/guantes";

const DT = 1 / 60;
const fist = (x: number, y: number, extra: Partial<Fist> = {}): Fist => ({
  x,
  y,
  speed: 2,
  thrust: 0,
  fist: false,
  visible: true,
  ...extra,
});
const away: Fist[] = [fist(-5, -5), fist(-5, -5)];

/** Un boxeador perfecto: pega a cada blanco con su mano y esquiva todo. */
function spar(state: GuantesState, seconds: number, events: number[] = []) {
  const hands: Fist[] = [fist(-5, -5), fist(-5, -5)];
  for (let i = 0; i < seconds * 60 && !state.over; i++) {
    hands[0]!.x = hands[1]!.x = -5;
    for (const pad of state.pads) {
      if (!pad.active || pad.age < 0.2) continue;
      hands[pad.hand]!.x = pad.x;
      hands[pad.hand]!.y = pad.y;
    }
    const lean = state.blow === BLOW.fromLeft ? 1 : state.blow === BLOW.fromRight ? -1 : 0;
    const count = stepGuantes(state, hands, lean, state.blow === BLOW.high ? 1 : 0, DT);
    for (let e = 0; e < count; e++) events.push(state.events[e]!.type);
  }
  return events;
}

describe("guantes: golpes", () => {
  it("cuenta como golpe la mano rápida, el empuje o el puño; quieta y abierta, no", () => {
    expect(isPunch(fist(0, 0, { speed: GUANTES.punchSpeed }))).toBe(true);
    expect(isPunch(fist(0, 0, { speed: 0, thrust: GUANTES.thrust }))).toBe(true);
    expect(isPunch(fist(0, 0, { speed: 0, fist: true }))).toBe(true);
    expect(isPunch(fist(0, 0, { speed: 0.1 }))).toBe(false);
    expect(isPunch(fist(0, 0, { visible: false }))).toBe(false);
  });

  it("pegarle al blanco suma, y más fuerte suma más", () => {
    const soft = createGuantes(1);
    const softPad = lightPad(soft)!;
    stepGuantes(soft, [fist(softPad.x, softPad.y, { speed: GUANTES.punchSpeed })], 0, 0, DT);
    const hard = createGuantes(1);
    const hardPad = lightPad(hard)!;
    stepGuantes(hard, [fist(hardPad.x, hardPad.y, { speed: GUANTES.powerSpeed * 2 })], 0, 0, DT);
    expect(soft.punches).toBe(1);
    expect(soft.score).toBeGreaterThanOrEqual(GUANTES.hitPoints);
    expect(hard.score).toBe(GUANTES.hitPoints + GUANTES.powerPoints);
    expect(hard.score).toBeGreaterThan(soft.score);
    expect(hard.energy).toBeGreaterThan(soft.energy);
  });

  it("con dos manos, la del color del blanco vale más", () => {
    const right = createGuantes(1);
    const a = lightPad(right)!;
    const hands = [fist(-5, -5), fist(-5, -5)];
    hands[a.hand] = fist(a.x, a.y, { speed: GUANTES.powerSpeed });
    stepGuantes(right, hands, 0, 0, DT);

    const wrong = createGuantes(1);
    const b = lightPad(wrong)!;
    const other = [fist(-5, -5), fist(-5, -5)];
    other[1 - b.hand] = fist(b.x, b.y, { speed: GUANTES.powerSpeed });
    stepGuantes(wrong, other, 0, 0, DT);
    expect(right.score).toBe(Math.round(wrong.score * GUANTES.rightHand));
  });

  it("un blanco que se apaga solo es un fallo y corta el combo", () => {
    const state = createGuantes(1);
    state.combo = 5;
    state.nextPad = 99;
    state.nextBlow = 99;
    const pad = lightPad(state)!;
    const events: number[] = [];
    for (let i = 0; i < 60 * 3; i++) {
      const count = stepGuantes(state, away, 0, 0, DT);
      for (let e = 0; e < count; e++) events.push(state.events[e]!.type);
    }
    expect(pad.active).toBe(false);
    expect(events).toContain(GUANTES_EVENT.miss);
    expect(state.combo).toBe(0);
    expect(punchAccuracy(state)).toBe(0);
  });

  it("los blancos quedan en pantalla, alternando manos", () => {
    const state = createGuantes(7);
    const hands = new Set<number>();
    for (let i = 0; i < 100; i++) {
      const pad = lightPad(state)!;
      expect(pad.x).toBeGreaterThan(GUANTES.padRadius);
      expect(pad.x).toBeLessThan(state.aspect - GUANTES.padRadius);
      expect(pad.y).toBeGreaterThan(GUANTES.padRadius);
      expect(pad.y).toBeLessThan(1 - GUANTES.padRadius);
      hands.add(pad.hand);
      pad.active = false;
    }
    expect(hands.size).toBe(2);
  });
});

describe("guantes: esquivar", () => {
  it("cada golpe se esquiva para el lado contrario, o agachándose", () => {
    expect(dodges(BLOW.fromLeft, 0.6, 0)).toBe(true);
    expect(dodges(BLOW.fromLeft, -0.6, 0)).toBe(false);
    expect(dodges(BLOW.fromRight, -0.6, 0)).toBe(true);
    expect(dodges(BLOW.fromRight, 0, 1)).toBe(false);
    expect(dodges(BLOW.high, 0, 1)).toBe(true);
    expect(dodges(BLOW.high, 1, 0)).toBe(false);
  });

  it("el golpe se anuncia antes y, si no se esquiva, resta y corta el combo", () => {
    const state = createGuantes(3);
    state.nextPad = 999;
    state.nextBlow = 0.01;
    state.score = 200;
    state.combo = 4;
    const events: number[] = [];
    let warnedAt = -1;
    let takenAt = -1;
    for (let i = 0; i < 60 * 3; i++) {
      const count = stepGuantes(state, away, 0, 0, DT);
      for (let e = 0; e < count; e++) {
        events.push(state.events[e]!.type);
        if (state.events[e]!.type === GUANTES_EVENT.warn && warnedAt < 0) warnedAt = state.time;
        if (state.events[e]!.type === GUANTES_EVENT.taken && takenAt < 0) takenAt = state.time;
      }
      state.nextBlow = 999;
    }
    expect(takenAt - warnedAt).toBeCloseTo(GUANTES.warn, 1);
    expect(state.taken).toBe(1);
    expect(state.score).toBe(200 - GUANTES.takenPenalty);
    expect(state.combo).toBe(0);
  });
});

describe("guantes: rounds", () => {
  it("tres rounds de 45 s con descanso y termina solo", () => {
    const state = createGuantes(9);
    const events = spar(state, 200);
    expect(state.over).toBe(true);
    expect(state.round).toBe(GUANTES.rounds);
    expect(events.filter((type) => type === GUANTES_EVENT.rest)).toHaveLength(GUANTES.rounds - 1);
    expect(events.filter((type) => type === GUANTES_EVENT.round)).toHaveLength(GUANTES.rounds - 1);
    const total =
      GUANTES.rounds * GUANTES.roundSeconds + (GUANTES.rounds - 1) * GUANTES.restSeconds;
    expect(state.time).toBeGreaterThan(total - 0.1);
    expect(state.time).toBeLessThan(total + 0.2);
    // Perfecto: le pegó a todo, esquivó todo y llenó la energía.
    expect(state.punches).toBeGreaterThan(100);
    expect(punchAccuracy(state)).toBe(100);
    expect(state.taken).toBe(0);
    expect(state.dodged).toBeGreaterThan(8);
    expect(state.bestCombo).toBe(state.punches);
    expect(energyMeter(state)).toBe(1);
  });

  it("en el descanso no se encienden blancos", () => {
    const state = createGuantes(9);
    spar(state, GUANTES.roundSeconds + 1);
    expect(state.resting).toBe(true);
    for (let i = 0; i < 60 * 3; i++) {
      stepGuantes(state, away, 0, 0, DT);
      expect(state.pads.some((pad) => pad.active)).toBe(false);
    }
  });

  it("es determinista y cada round aprieta más", () => {
    expect(spar(createGuantes(4), 60)).toEqual(spar(createGuantes(4), 60));
    expect(guantesDifficulty(1, GUANTES.roundSeconds)).toBe(0);
    expect(guantesDifficulty(3, 0)).toBe(1);
    expect(padLife(1)).toBeLessThan(padLife(0));
    expect(padInterval(1)).toBeLessThan(padInterval(0));
    expect(comboMultiplier(GUANTES.comboStep)).toBe(2);
    expect(comboMultiplier(999)).toBe(GUANTES.maxMultiplier);
    const state = createGuantes(4);
    spar(state, 30);
    resetGuantes(state, 4, state.aspect);
    expect(state.score).toBe(0);
    expect(state.round).toBe(1);
  });
});
