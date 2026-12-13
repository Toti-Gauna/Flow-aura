import { describe, expect, it } from "vitest";

import {
  accuracy,
  advance,
  buildChart,
  comboMultiplier,
  createRitmo,
  grade,
  JUDGE,
  padAt,
  RITMO,
  RITMO_PADS,
  strike,
} from "@/lib/games/ritmo/ritmo";
import {
  degreeNote,
  patternDegree,
  RITMO_TRACKS,
  sectionAt,
  STEPS_PER_BAR,
  STEPS_PER_SECTION,
  stepSeconds,
  trackById,
  trackSeconds,
} from "@/lib/games/ritmo/tracks";

describe("ritmo: temas", () => {
  it("hay tres temas distintos en tempo y escala", () => {
    expect(RITMO_TRACKS).toHaveLength(3);
    expect(new Set(RITMO_TRACKS.map((track) => track.bpm)).size).toBe(3);
    expect(new Set(RITMO_TRACKS.map((track) => track.scale.join())).size).toBe(3);
    expect(trackById("no-existe").id).toBe("brisa");
  });

  it.each(RITMO_TRACKS)("$id: patrones bien formados y alrededor de un minuto", (track) => {
    for (const key of track.arrangement) expect(track.sections[key]).toBeDefined();
    for (const part of Object.values(track.sections)) {
      expect(part.kick).toHaveLength(STEPS_PER_BAR);
      expect(part.snare).toHaveLength(STEPS_PER_BAR);
      expect(part.hat).toHaveLength(STEPS_PER_BAR);
      expect(part.bass).toHaveLength(STEPS_PER_SECTION);
      expect(part.lead).toHaveLength(STEPS_PER_SECTION);
      expect(part.kick + part.snare + part.hat).toMatch(/^[xX.]+$/);
      expect(part.bass + part.lead).toMatch(/^[0-9a-e.]+$/);
    }
    expect(trackSeconds(track)).toBeGreaterThan(55);
    expect(trackSeconds(track)).toBeLessThan(75);
    // La melodía queda en un registro cantable.
    for (const part of Object.values(track.sections)) {
      for (const char of part.lead) {
        const degree = patternDegree(char);
        if (degree < 0) continue;
        expect(degreeNote(track, degree)).toBeGreaterThanOrEqual(55);
        expect(degreeNote(track, degree)).toBeLessThanOrEqual(90);
      }
    }
    expect(sectionAt(track, 0)).toBe(track.sections[track.arrangement[0]!]);
    expect(sectionAt(track, track.arrangement.length * STEPS_PER_SECTION)).toBeNull();
  });

  it("los grados pasan de octava", () => {
    const track = RITMO_TRACKS[0]!;
    expect(degreeNote(track, 0)).toBe(track.root);
    expect(degreeNote(track, track.scale.length)).toBe(track.root + 12);
    expect(patternDegree(".")).toBe(-1);
    expect(patternDegree("a")).toBe(10);
  });
});

describe("ritmo: notas", () => {
  it.each(RITMO_TRACKS)(
    "$id: las notas caen en pasos del secuenciador y se pueden alcanzar",
    (track) => {
      const notes = buildChart(track);
      const step = stepSeconds(track);
      expect(notes.length).toBeGreaterThan(40);
      // La introducción no tiene notas: hay tiempo para verlas venir.
      expect(notes[0]!.t).toBeGreaterThanOrEqual(RITMO.travel);
      const lanes = new Set<number>();
      for (let i = 0; i < notes.length; i++) {
        const note = notes[i]!;
        expect(Math.abs(note.t / step - Math.round(note.t / step))).toBeLessThan(1e-6);
        expect(note.lane).toBeGreaterThanOrEqual(0);
        expect(note.lane).toBeLessThan(RITMO.lanes);
        lanes.add(note.lane);
        if (i > 0) {
          expect(note.t - notes[i - 1]!.t).toBeGreaterThanOrEqual(RITMO.minGap - 1e-6);
          // Nunca salta más de un carril de una nota a la otra.
          expect(Math.abs(note.lane - notes[i - 1]!.lane)).toBeLessThanOrEqual(1);
        }
      }
      expect(lanes.size).toBe(RITMO.lanes);
      expect(buildChart(track)).toEqual(notes);
    },
  );
});

describe("ritmo: juicio", () => {
  const track = RITMO_TRACKS[0]!;

  it("perfecto, bien y al aire según la ventana", () => {
    const state = createRitmo(track);
    const [a, b, c] = state.notes;
    expect(strike(state, a!.lane, a!.t + RITMO.perfect * 0.9)).toBe(JUDGE.perfect);
    expect(strike(state, b!.lane, b!.t - RITMO.good * 0.9)).toBe(JUDGE.good);
    expect(strike(state, c!.lane, c!.t - RITMO.good * 1.5)).toBe(JUDGE.pending);
    expect(strike(state, (c!.lane + 2) % 4, c!.t)).toBe(JUDGE.pending);
    expect(state.perfect).toBe(1);
    expect(state.good).toBe(1);
    expect(state.score).toBe(RITMO.perfectPoints + RITMO.goodPoints);
    expect(state.combo).toBe(2);
    // Una nota ya golpeada no se golpea dos veces.
    expect(strike(state, a!.lane, a!.t)).toBe(JUDGE.pending);
  });

  it("una nota que pasa de largo es un fallo y corta el combo", () => {
    const state = createRitmo(track);
    const first = state.notes[0]!;
    strike(state, first.lane, first.t);
    const second = state.notes[1]!;
    expect(advance(state, second.t + RITMO.good * 0.5)).toBe(0);
    expect(advance(state, second.t + RITMO.good + 0.01)).toBe(1);
    expect(second.judge).toBe(JUDGE.miss);
    expect(state.combo).toBe(0);
    expect(state.bestCombo).toBe(1);
  });

  it("tocar todo perfecto da 100 %, nota S y el multiplicador sube", () => {
    const state = createRitmo(track);
    for (const note of state.notes) {
      advance(state, note.t);
      strike(state, note.lane, note.t);
    }
    advance(state, state.duration + 1);
    expect(state.over).toBe(true);
    expect(state.miss).toBe(0);
    expect(accuracy(state)).toBe(100);
    expect(grade(accuracy(state))).toBe("S");
    expect(state.bestCombo).toBe(state.notes.length);
    expect(state.score).toBeGreaterThan(state.notes.length * RITMO.perfectPoints);
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(RITMO.comboStep)).toBe(2);
    expect(comboMultiplier(999)).toBe(RITMO.maxMultiplier);
  });

  it("no tocar nada da 0 % y nota D", () => {
    const state = createRitmo(track);
    advance(state, state.duration + 1);
    expect(state.miss).toBe(state.notes.length);
    expect(accuracy(state)).toBe(0);
    expect(grade(0)).toBe("D");
    expect(grade(72)).toBe("B");
    expect(grade(86)).toBe("A");
  });
});

describe("ritmo: parches", () => {
  it("hay dos por lado, a dos alturas, y `padAt` los encuentra", () => {
    const aspect = 16 / 9;
    expect(RITMO_PADS.filter((pad) => pad.fx < 0.5)).toHaveLength(2);
    expect(RITMO_PADS.filter((pad) => pad.fx > 0.5)).toHaveLength(2);
    RITMO_PADS.forEach((pad, lane) => {
      expect(padAt(pad.fx * aspect, pad.y, aspect)).toBe(lane);
    });
    expect(padAt(0.5 * aspect, 0.3, aspect)).toBe(-1);
  });
});
