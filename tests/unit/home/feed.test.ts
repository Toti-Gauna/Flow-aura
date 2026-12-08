import { describe, expect, it } from "vitest";

import { MockContentProvider } from "@/lib/content";
import { catalog } from "@/lib/content/mock/catalog";
import { CHANNELS } from "@/lib/content/mock/channels";
import { compactEpgTitles, daySchedule, programAt } from "@/lib/content/mock/epg";
import { getHomeFeed } from "@/lib/home";

const provider = new MockContentProvider();

describe("feed de la Home", () => {
  it("arma las secciones en orden", async () => {
    const feed = await getHomeFeed(provider);
    expect(feed.billboard.length).toBeGreaterThan(1);
    expect(feed.billboard.every((title) => !title.comingSoon)).toBe(true);
    expect(feed.sections.map((section) => section.id)).toEqual([
      "continue",
      "for-you",
      "top10",
      "live",
      "new",
      "because",
      "trending",
      "collections",
      "games",
      "kids",
      "coming-soon",
    ]);
    expect(feed.genres["ciencia-ficcion"]).toBe("Ciencia ficción");
  });

  it("'Porque viste' nombra el último título y no lo repite", async () => {
    const feed = await getHomeFeed(provider);
    const continuing = feed.sections.find((section) => section.kind === "continue");
    const because = feed.sections.find((section) => section.id === "because");
    if (continuing?.kind !== "continue" || because?.kind !== "titles") throw new Error("faltan");
    const last = continuing.entries[0]!.title;
    expect(because.title).toBe(`Porque viste ${last.name}`);
    expect(because.items.some((title) => title.slug === last.slug)).toBe(false);
  });

  it("'Tu Aura recomienda' no incluye lo que se está viendo", async () => {
    const feed = await getHomeFeed(provider);
    const continuing = feed.sections.find((section) => section.kind === "continue");
    const forYou = feed.sections.find((section) => section.id === "for-you");
    if (continuing?.kind !== "continue" || forYou?.kind !== "titles") throw new Error("faltan");
    const watching = new Set(continuing.entries.map((entry) => entry.title.slug));
    expect(forYou.items.some((title) => watching.has(title.slug))).toBe(false);
  });

  it("colecciones y próximos estrenos", async () => {
    const feed = await getHomeFeed(provider);
    const collections = feed.sections.find((section) => section.kind === "collections");
    const upcoming = feed.sections.find((section) => section.kind === "coming-soon");
    if (collections?.kind !== "collections" || upcoming?.kind !== "coming-soon") {
      throw new Error("faltan");
    }
    expect(collections.collections.length).toBeGreaterThan(2);
    for (const collection of collections.collections) {
      expect(collection.posters.length).toBeGreaterThan(0);
    }
    expect(upcoming.items.every(({ releaseDate }) => /^\d{4}-\d{2}-\d{2}$/.test(releaseDate))).toBe(
      true,
    );
  });
});

describe("grilla en el cliente", () => {
  const titles = catalog().map((entry) => entry.title);
  const channel = CHANNELS[0]!;

  it("los títulos livianos dan la misma programación", () => {
    const full = daySchedule(channel, "2026-12-07", titles);
    const light = daySchedule(channel, "2026-12-07", compactEpgTitles(titles));
    const withoutSynopsis = (program: (typeof full)[number]) => ({ ...program, synopsis: "" });
    expect(light.map(withoutSynopsis)).toEqual(full.map(withoutSynopsis));
  });

  it("programAt devuelve el programa en emisión", () => {
    const at = new Date("2026-12-07T21:30:00Z");
    const program = programAt(channel, at, compactEpgTitles(titles));
    expect(program).not.toBeNull();
    expect(Date.parse(program!.startsAt)).toBeLessThanOrEqual(at.getTime());
    expect(Date.parse(program!.endsAt)).toBeGreaterThan(at.getTime());
    expect(program!.isLive).toBe(true);
  });
});
