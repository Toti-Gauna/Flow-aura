import { describe, expect, it } from "vitest";

import {
  autopilot,
  comboMultiplier,
  createFlight,
  FLIGHT,
  FLIGHT_EVENT,
  flightScore,
  groundHeight,
  pathX,
  resetFlight,
  ringAt,
  stepFlight,
  terrainHeight,
  type Ring,
} from "@/lib/games/vuelo/flight";

const DT = 1 / 60;
const blank = (): Ring => ({ x: 0, y: 0, d: 0, radius: 0, gold: false });

function fly(seed: number, seconds: number, pilot = true) {
  const state = createFlight(seed);
  const stick = { roll: 0, pitch: 0 };
  let events = 0;
  for (let i = 0; i < seconds * 60 && !state.over; i++) {
    if (pilot) autopilot(state, stick);
    events |= stepFlight(state, stick.roll, stick.pitch, DT);
  }
  return { state, events };
}

describe("Vuelo: recorrido", () => {
  it("la misma semilla da el mismo recorrido; otra, uno distinto", () => {
    const a = createFlight(7);
    const b = createFlight(7);
    const c = createFlight(8);
    const ra = ringAt(12, a.phases, blank());
    expect(ringAt(12, b.phases, blank())).toEqual(ra);
    expect(ringAt(12, c.phases, blank())).not.toEqual(ra);
    expect(terrainHeight(30, 500, a.phases)).toBe(terrainHeight(30, 500, b.phases));
  });

  it("los aros avanzan parejo, quedan sobre el suelo y bajo el techo, y uno de cada seis es dorado", () => {
    const { phases } = createFlight(3);
    let previous = ringAt(0, phases, blank());
    expect(previous.d).toBe(FLIGHT.firstRing);
    let gold = 0;
    for (let i = 1; i < 240; i++) {
      const ring = ringAt(i, phases, blank());
      expect(ring.d - previous.d).toBe(FLIGHT.ringSpacing);
      expect(ring.y).toBeGreaterThanOrEqual(groundHeight(ring.x, ring.d, phases) + 8);
      expect(ring.y).toBeLessThanOrEqual(FLIGHT.ceiling - 8);
      expect(Math.abs(ring.x - pathX(ring.d, phases))).toBeLessThanOrEqual(22.001);
      // El salto lateral entre aros se puede hacer a la velocidad de crucero.
      expect(Math.abs(ring.x - previous.x)).toBeLessThan(50);
      expect(ring.radius).toBeGreaterThanOrEqual(4);
      if (ring.gold) gold++;
      previous = ring;
    }
    expect(gold).toBe(Math.floor(240 / FLIGHT.goldEvery));
  });

  it("el fiordo es más bajo que las montañas de los costados", () => {
    const { phases } = createFlight(5);
    let centre = 0;
    let sides = 0;
    for (let d = 0; d < 6000; d += 40) {
      const x = pathX(d, phases);
      centre = Math.max(centre, terrainHeight(x, d, phases));
      sides = Math.max(sides, terrainHeight(x + 140, d, phases), terrainHeight(x - 140, d, phases));
    }
    expect(centre).toBeLessThan(21);
    expect(sides).toBeGreaterThan(55);
  });
});

describe("Vuelo: partida", () => {
  it("el piloto automático pasa por casi todos los aros: el recorrido se puede volar", () => {
    for (const seed of [1, 2, 3, 11]) {
      const { state } = fly(seed, 90);
      expect(state.over).toBe(false);
      expect(state.lives).toBe(FLIGHT.lives);
      expect(state.rings).toBeGreaterThan(50);
      expect(state.missed).toBeLessThanOrEqual(state.rings * 0.12);
      expect(state.bestCombo).toBeGreaterThanOrEqual(8);
    }
  });

  it("los aros suman con combo, cargan combustible y aceleran", () => {
    const state = createFlight(4);
    const stick = { roll: 0, pitch: 0 };
    let events = 0;
    while (state.rings < 1) {
      autopilot(state, stick);
      events = stepFlight(state, stick.roll, stick.pitch, DT);
    }
    expect(events & FLIGHT_EVENT.ring).toBeTruthy();
    expect(state.combo).toBe(1);
    expect(state.points).toBe(FLIGHT.ringPoints);
    expect(state.boost).toBeGreaterThan(1);
    while (state.rings < 3) {
      autopilot(state, stick);
      stepFlight(state, stick.roll, stick.pitch, DT);
    }
    expect(state.points).toBe(FLIGHT.ringPoints * (1 + 2 + 3));
    expect(flightScore(state)).toBeGreaterThan(state.points);
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(40)).toBe(FLIGHT.maxCombo);
  });

  it("errarle a un aro corta el combo", () => {
    const state = createFlight(4);
    const stick = { roll: 0, pitch: 0 };
    while (state.rings < 2) {
      autopilot(state, stick);
      stepFlight(state, stick.roll, stick.pitch, DT);
    }
    let events = 0;
    // Arriba de todo, lejos de los aros.
    while (!(events & FLIGHT_EVENT.miss) && !state.over) events = stepFlight(state, 0, 1, DT);
    expect(state.combo).toBe(0);
    expect(state.missed).toBeGreaterThan(0);
  });

  it("sin aros el combustible se acaba y termina la partida", () => {
    const state = createFlight(2);
    let events = 0;
    let seconds = 0;
    while (!state.over && seconds < 60) {
      events |= stepFlight(state, 0, 1, DT);
      seconds += DT;
    }
    expect(state.over).toBe(true);
    expect(events & FLIGHT_EVENT.over).toBeTruthy();
    expect(seconds).toBeGreaterThan(FLIGHT.fuelSeconds - 1);
    expect(seconds).toBeLessThan(FLIGHT.fuelSeconds + 12);
    expect(stepFlight(state, 0, 0, DT)).toBe(0);
  });

  it("clavarse contra el suelo cuesta una vida y da unos segundos de protección", () => {
    const state = createFlight(6);
    let events = 0;
    while (!(events & FLIGHT_EVENT.crash)) events = stepFlight(state, 0, -1, DT);
    expect(state.lives).toBe(FLIGHT.lives - 1);
    expect(state.shield).toBeGreaterThan(1.5);
    expect(state.y).toBeGreaterThan(groundHeight(state.x, state.d, state.phases) + 2);
    // Sigue en picada: con protección no pierde otra enseguida.
    for (let i = 0; i < 30; i++) stepFlight(state, 0, -1, DT);
    expect(state.lives).toBe(FLIGHT.lives - 1);
    while (!state.over) stepFlight(state, 0, -1, DT);
    expect(state.lives).toBe(0);
  });

  it("los mandos mueven el avión y nunca pasa el techo ni se va del corredor", () => {
    const state = createFlight(9);
    for (let i = 0; i < 300; i++) stepFlight(state, 1, 1, DT, true);
    expect(state.bank).toBeGreaterThan(0.8);
    expect(state.y).toBeLessThanOrEqual(FLIGHT.ceiling);
    expect(state.x - pathX(state.d, state.phases)).toBeLessThan(FLIGHT.corridor + 12);
    expect(state.x - pathX(0, state.phases)).toBeGreaterThan(40);
  });

  it("acelera con la distancia; la demo no gasta ni suma", () => {
    const demo = createFlight(1);
    const stick = { roll: 0, pitch: 0 };
    for (let i = 0; i < 60 * 40; i++) {
      autopilot(demo, stick);
      stepFlight(demo, stick.roll, stick.pitch, DT, true);
    }
    expect(demo.fuel).toBe(1);
    expect(demo.points).toBe(0);
    expect(demo.lives).toBe(FLIGHT.lives);
    expect(demo.speed).toBeGreaterThan(FLIGHT.baseSpeed + 4);
    resetFlight(demo, 1);
    expect(demo.d).toBe(0);
    expect(demo.speed).toBe(FLIGHT.baseSpeed);
  });
});
