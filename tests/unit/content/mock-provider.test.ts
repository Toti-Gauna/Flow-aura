import { describe, expect, it } from "vitest";

import {
  MockContentProvider,
  channelSchema,
  programSchema,
  railSchema,
  titleSchema,
  titleSummarySchema,
} from "@/lib/content";
import { monogram } from "@/lib/content/mock/art";
import { catalog } from "@/lib/content/mock/catalog";
import { CHANNELS } from "@/lib/content/mock/channels";
import { localDayKey, localMidnight } from "@/lib/content/mock/epg";

const NOW = new Date("2026-12-07T21:30:00Z"); // 18:30 en Argentina
const HOUR = 3_600_000;
const provider = new MockContentProvider({ now: () => NOW });

describe("catálogo mock", () => {
  it("tiene 120 títulos válidos con slugs e ids únicos", () => {
    const titles = catalog().map((entry) => entry.title);
    expect(titles).toHaveLength(120);
    for (const title of titles) titleSchema.parse(title);
    expect(new Set(titles.map((t) => t.slug)).size).toBe(120);
    expect(new Set(titles.map((t) => t.id)).size).toBe(120);
    const types = titles.map((t) => t.type);
    expect(types.filter((t) => t === "movie")).toHaveLength(60);
    expect(types.filter((t) => t === "series")).toHaveLength(50);
    expect(types.filter((t) => t === "special")).toHaveLength(10);
  });

  it("es determinista: dos llamadas producen exactamente lo mismo", () => {
    expect(JSON.stringify(catalog())).toBe(JSON.stringify(catalog()));
  });

  it("las series tienen temporadas con episodios y las películas no", () => {
    for (const { title, seasons } of catalog()) {
      if (title.type === "series") {
        expect(seasons.length).toBe(title.seasonCount);
        expect(seasons.every((s) => s.episodes.length >= 6)).toBe(true);
        expect(title.durationMinutes).toBeNull();
      } else {
        expect(seasons).toHaveLength(0);
        expect(title.durationMinutes).toBeGreaterThan(0);
      }
    }
  });

  it("los próximos estrenos no tienen stream y el resto sí", () => {
    for (const { title } of catalog()) {
      expect(title.streamUrl === null).toBe(title.comingSoon);
    }
  });
});

describe("MockContentProvider", () => {
  it("filtra, ordena y pagina", async () => {
    const page = await provider.getTitles({ type: "movie", pageSize: 25 });
    expect(page.totalItems).toBe(60);
    expect(page.totalPages).toBe(3);
    expect(page.items).toHaveLength(25);
    for (const item of page.items) titleSummarySchema.parse(item);

    const kids = await provider.getTitles({ kids: true, pageSize: 200 });
    expect(kids.items.every((t) => t.isKids)).toBe(true);

    const drama = await provider.getTitles({ genre: "drama", sort: "name", pageSize: 200 });
    const names = drama.items.map((t) => t.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "es")));
    expect(drama.items.every((t) => t.genres.includes("drama"))).toBe(true);

    const last = await provider.getTitles({ page: 99 });
    expect(last.page).toBe(last.totalPages);
  });

  it("devuelve null o vacío para slugs inexistentes", async () => {
    expect(await provider.getTitle("no-existe")).toBeNull();
    expect(await provider.getSeasons("no-existe")).toEqual([]);
    expect(await provider.getSimilar("no-existe")).toEqual([]);
  });

  it("los similares comparten género y no incluyen al título", async () => {
    const [first] = catalog();
    const base = first!.title;
    const similar = await provider.getSimilar(base.slug, 8);
    expect(similar.length).toBeGreaterThan(0);
    expect(similar.length).toBeLessThanOrEqual(8);
    expect(similar.some((t) => t.slug === base.slug)).toBe(false);
    expect(similar.every((t) => t.genres.some((g) => base.genres.includes(g)))).toBe(true);
  });

  it("destacado, top 10 y rails", async () => {
    const featured = await provider.getFeatured();
    expect(featured.comingSoon).toBe(false);
    expect(await provider.getFeatured()).toEqual(featured);

    const top = await provider.getTop10();
    expect(top).toHaveLength(10);

    const rails = await provider.getHomeRails();
    expect(rails.length).toBeGreaterThanOrEqual(8);
    for (const rail of rails) {
      railSchema.parse(rail);
      expect(rail.items.length).toBeGreaterThan(0);
    }
    expect(rails[0]?.kind).toBe("top10");
    expect(rails.find((r) => r.kind === "coming-soon")?.items.length).toBeGreaterThan(0);
  });

  it("busca sin importar acentos ni mayúsculas", async () => {
    const results = await provider.search("NEON");
    expect(results.map((t) => t.name)).toContain("Distrito Neón");
    expect(await provider.search("   ")).toEqual([]);
    const byGenre = await provider.search("animacion", 50);
    expect(byGenre.length).toBeGreaterThan(0);
  });

  it("antepone el basePath a las imágenes", async () => {
    const withBase = new MockContentProvider({ assetBase: "/flow-aura", now: () => NOW });
    const [title] = (await withBase.getTitles({ pageSize: 1 })).items;
    expect(title?.images.poster).toMatch(/^\/flow-aura\/content\/posters\/.+\.svg$/);
    const [channel] = await withBase.getChannels();
    expect(channel?.logo).toMatch(/^\/flow-aura\/content\/channels\//);
  });
});

describe("TV en vivo y grilla", () => {
  it("20 canales con números únicos", async () => {
    const channels = await provider.getChannels();
    expect(channels).toHaveLength(20);
    for (const channel of channels) channelSchema.parse(channel);
    expect(new Set(channels.map((c) => c.number)).size).toBe(20);
  });

  it("la grilla de 7 días es continua y marca un solo programa en vivo", async () => {
    const from = localMidnight(localDayKey(NOW));
    const to = new Date(from.getTime() + 7 * 24 * HOUR);
    for (const channel of await provider.getChannels()) {
      const programs = await provider.getSchedule(channel.slug, { from, to });
      for (const program of programs) programSchema.parse(program);
      expect(Date.parse(programs[0]!.startsAt)).toBeLessThanOrEqual(from.getTime());
      expect(Date.parse(programs.at(-1)!.endsAt)).toBeGreaterThanOrEqual(to.getTime());
      for (let i = 1; i < programs.length; i++) {
        expect(programs[i]!.startsAt).toBe(programs[i - 1]!.endsAt);
      }
      expect(programs.filter((p) => p.isLive)).toHaveLength(1);
    }
  });

  it("filtra por rango y devuelve vacío para canales inexistentes", async () => {
    const [channel] = await provider.getChannels();
    const from = new Date(NOW.getTime() - HOUR);
    const to = new Date(NOW.getTime() + HOUR);
    const programs = await provider.getSchedule(channel!.slug, { from, to });
    expect(programs.length).toBeGreaterThan(0);
    for (const p of programs) {
      expect(Date.parse(p.endsAt)).toBeGreaterThan(from.getTime());
      expect(Date.parse(p.startsAt)).toBeLessThan(to.getTime());
    }
    expect(await provider.getSchedule("no-existe", { from, to })).toEqual([]);
  });

  it("los programas que remiten al catálogo apuntan a títulos reales", async () => {
    const slugs = new Set(catalog().map((e) => e.title.slug));
    const from = localMidnight(localDayKey(NOW));
    const to = new Date(from.getTime() + 24 * HOUR);
    const linked = (
      await Promise.all(
        (await provider.getChannels()).map((c) => provider.getSchedule(c.slug, { from, to })),
      )
    )
      .flat()
      .filter((p) => p.titleSlug !== null);
    expect(linked.length).toBeGreaterThan(0);
    expect(linked.every((p) => slugs.has(p.titleSlug!))).toBe(true);
  });
});

describe("logos de canal", () => {
  it("cada canal tiene un monograma propio que saltea conectores", () => {
    expect(monogram("Folk y Raíz")).toBe("FR");
    expect(monogram("Clásicos del Sur")).toBe("CS");
    expect(monogram("Risas")).toBe("R");
    const monograms = CHANNELS.map((channel) => monogram(channel.name));
    expect(new Set(monograms).size).toBe(CHANNELS.length);
  });
});
