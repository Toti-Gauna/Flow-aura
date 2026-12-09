import { describe, expect, it } from "vitest";

import { applyEvents, createState, type GameEvent } from "@/lib/gamification/engine";
import {
  hourLabel,
  minutesComparison,
  monthName,
  personaFor,
  pickYear,
  wrappedFrom,
} from "@/lib/gamification/wrapped";

const NOW = new Date(2026, 11, 9, 21).getTime();
const MINUTE = 60_000;

function watched(): ReturnType<typeof createState> {
  const events: GameEvent[] = [];
  const add = (slug: string, name: string, genres: string[], minutes: number, at: number) => {
    for (let i = 0; i < minutes / 10; i++) {
      events.push({
        id: `${slug}:${at}:${i}`,
        at: at + i * MINUTE,
        type: "watch",
        slug,
        name,
        minutes: 10,
        genres,
      });
    }
  };
  add("a", "Alfa", ["drama"], 90, NOW - 2 * 3_600_000);
  add("b", "Beta", ["comedia", "drama"], 40, NOW - 26 * 3_600_000);
  return applyEvents(createState("w", NOW - 5 * 86_400_000), events, NOW).state;
}

describe("Wrapped", () => {
  it("arma el año con top de títulos, géneros, hora pico y mes", () => {
    const data = wrappedFrom(watched(), { now: NOW, genreNames: { drama: "Drama" } });
    expect(data).not.toBeNull();
    expect(data).toMatchObject({ year: 2026, sample: false, minutes: 130, days: 2 });
    expect(data?.titles.map((title) => title.slug)).toEqual(["a", "b"]);
    expect(data?.genres[0]).toMatchObject({ id: "drama", name: "Drama" });
    expect(data?.genres[1]).toMatchObject({ id: "comedia", name: "comedia" });
    expect(data?.genres.reduce((sum, genre) => sum + genre.share, 0)).toBeCloseTo(1);
    expect(data?.bestMonth).toBe(11);
    expect(data?.peakHour).toBe(19);
    expect(data?.persona.name).toBe("Prime time");
  });

  it("con pocos datos usa un ejemplo avisado, y sin títulos no arma nada", () => {
    const empty = createState("vacio", NOW);
    expect(pickYear(empty)).toBeNull();
    expect(wrappedFrom(empty, { now: NOW })).toBeNull();
    const sample = wrappedFrom(empty, {
      now: NOW,
      sampleTitles: [{ slug: "x", name: "Equis", type: "series", genres: ["drama"] }],
    });
    expect(sample?.sample).toBe(true);
    expect(sample?.minutes).toBeGreaterThan(0);
  });

  it("en enero, si el año nuevo todavía no tiene datos, muestra el anterior", () => {
    const state = watched();
    const january = {
      ...state,
      lastYear: state.year,
      year: { ...state.year!, year: 2027, minutes: 5 },
    };
    expect(pickYear(january)?.year).toBe(2026);
  });

  it("personajes por horario, comparaciones y etiquetas", () => {
    expect(personaFor(2).name).toBe("Búho de medianoche");
    expect(personaFor(7).name).toBe("Madrugador");
    expect(personaFor(12).name).toBe("Maratonista de mediodía");
    expect(personaFor(16).name).toBe("Fan de la siesta");
    expect(personaFor(20).name).toBe("Prime time");
    expect(personaFor(23).name).toBe("Trasnochador");
    expect(minutesComparison(2200)).toBe("Es como ver 20 películas seguidas.");
    expect(minutesComparison(90)).toBe("Es como 2 episodios.");
    expect(minutesComparison(30)).toBe("Es como un episodio largo.");
    expect(hourLabel(23)).toBe("23 a 0 h");
    expect(monthName(0)).toBe("enero");
  });
});
