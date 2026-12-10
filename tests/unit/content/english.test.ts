import { describe, expect, it } from "vitest";

import { MockContentProvider } from "@/lib/content";
import { catalog } from "@/lib/content/mock/catalog";
import { categoryName, CHANNELS } from "@/lib/content/mock/channels";
import { compactEpgTitles, daySchedule, localDayKey } from "@/lib/content/mock/epg";
import {
  ACHIEVEMENTS,
  achievementText,
  QUEST_TEXT_EN,
  QUESTS,
  questText,
  rewardLabel,
  SEASON_PASS_REWARDS,
} from "@/lib/gamification/catalog";
import { minutesComparison, monthName, personaFor } from "@/lib/gamification/wrapped";
import { noteName } from "@/lib/gestures/sandbox";

/**
 * Contenido en inglés (docs/I18N.md): el catálogo mock, la grilla y los textos de la
 * gamificación existen en los dos idiomas con la misma estructura, así un link o una
 * recomendación lleva al mismo título en cualquiera de los dos.
 */

const NOW = new Date("2026-12-07T21:30:00Z");

describe("catálogo mock en inglés", () => {
  const es = catalog("es");
  const en = catalog("en");

  it("tiene los mismos títulos, en el mismo orden y con la misma estructura", () => {
    expect(en.map((entry) => entry.title.slug)).toEqual(es.map((entry) => entry.title.slug));
    expect(en.map((entry) => entry.title.name)).toEqual(es.map((entry) => entry.title.name));
    expect(en.map((entry) => entry.title.year)).toEqual(es.map((entry) => entry.title.year));
    expect(en.map((entry) => entry.seasons.map((season) => season.episodes.length))).toEqual(
      es.map((entry) => entry.seasons.map((season) => season.episodes.length)),
    );
  });

  it("con sinopsis, temporadas y roles en inglés", () => {
    const different = en.filter(
      (entry, index) => entry.title.synopsis !== es[index]?.title.synopsis,
    );
    expect(different.length).toBe(en.length);
    const series = en.find((entry) => entry.seasons.length > 0);
    expect(series?.seasons[0]?.name).toBe("Season 1");
    expect(series?.seasons[0]?.episodes[0]?.name).toBe("Pilot");
  });

  it("los rieles de la Home se titulan en inglés", async () => {
    const provider = new MockContentProvider({ now: () => NOW, locale: "en" });
    const titles = (await provider.getHomeRails()).map((rail) => rail.title);
    expect(titles).toContain("Top 10 in Argentina today");
    expect(titles).not.toContain("Top 10 en Argentina hoy");
    const genres = (await provider.getGenres()).map((genre) => genre.name);
    expect(genres).toContain("Comedy");
  });
});

describe("TV en vivo en inglés", () => {
  it("las categorías son ids en español y se muestran en el idioma", () => {
    expect(categoryName("Noticias", "en")).toBe("News");
    expect(categoryName("Noticias", "es")).toBe("Noticias");
    expect(categoryName("Inventada", "en")).toBe("Inventada");
  });

  it("la grilla tiene los mismos horarios y títulos en los dos idiomas", () => {
    const titles = compactEpgTitles(catalog("es").map((entry) => entry.title));
    const day = localDayKey(NOW);
    for (const channel of CHANNELS.slice(0, 4)) {
      const es = daySchedule(channel, day, titles, "es");
      const en = daySchedule(channel, day, titles, "en");
      expect(en.map((program) => [program.id, program.startsAt, program.endsAt])).toEqual(
        es.map((program) => [program.id, program.startsAt, program.endsAt]),
      );
    }
  });
});

describe("gamificación en inglés", () => {
  it("cada logro y cada misión tiene nombre y descripción en inglés", () => {
    for (const achievement of ACHIEVEMENTS) {
      // Algunos nombres son iguales en los dos idiomas ("Supernova"); la descripción no.
      const text = achievementText(achievement, "en");
      expect(text.description, achievement.key).not.toBe(
        achievementText(achievement, "es").description,
      );
      expect(text.name.length).toBeGreaterThan(0);
    }
    for (const quest of QUESTS) {
      expect(QUEST_TEXT_EN[quest.key], quest.key).toBeDefined();
      expect(questText(quest, "en").description).not.toBe(quest.description);
    }
  });

  it("las recompensas del pase y el resumen del año también", () => {
    const frame = SEASON_PASS_REWARDS.find((reward) => reward.kind === "marco");
    expect(frame).toBeDefined();
    if (frame) expect(rewardLabel(frame, "en")).toBe(`Frame Aurora ${frame.tier}`);
    expect(personaFor(20, "en").name).toBe("Prime time");
    expect(personaFor(2, "en").name).toBe("Midnight owl");
    expect(monthName(11, "en")).toBe("december");
    expect(monthName(11, "es")).toBe("diciembre");
    expect(minutesComparison(600, "en")).not.toBe(minutesComparison(600, "es"));
  });
});

describe("sandbox en inglés", () => {
  it("las notas usan el cifrado americano", () => {
    expect(noteName(0, "en")).toBe("A3");
    expect(noteName(0, "es")).toBe("La3");
    expect(noteName(3, "en")).toBe("C4");
  });
});
