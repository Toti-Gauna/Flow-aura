// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  ClosedCatalogProvider,
  createContentProvider,
  MockContentProvider,
  TmdbContentProvider,
} from "@/lib/content";

const NOW = new Date("2026-12-07T12:00:00Z");

describe("catálogo cerrado (sitio estático con TMDB)", () => {
  it("junta Home, destacados, Top 10 y las primeras páginas", async () => {
    const inner = new MockContentProvider({ now: () => NOW });
    const closed = new ClosedCatalogProvider(inner, { pages: 1 });
    const known = await closed.catalog();
    const rails = await inner.getHomeRails();
    for (const rail of rails) {
      for (const item of rail.items) expect(known.has(item.slug)).toBe(true);
    }
    expect(known.size).toBeLessThan(120);
    // Solo campos de tarjeta: nada de sinopsis en el catálogo.
    expect(Object.keys(known.values().next().value!)).not.toContain("synopsis");
  });

  it("filtra similares, búsquedas y fichas a ese conjunto", async () => {
    const inner = new MockContentProvider({ now: () => NOW });
    const closed = new ClosedCatalogProvider(inner, { pages: 1 });
    const known = await closed.catalog();
    const all = (await inner.getTitles({ pageSize: 500 })).items;
    const outside = all.find((title) => !known.has(title.slug))!;
    expect(outside).toBeDefined();

    expect(await closed.getTitle(outside.slug)).toBeNull();
    const inside = [...known.keys()][0]!;
    expect(await closed.getTitle(inside)).not.toBeNull();

    const similar = await closed.getSimilar(inside, 8);
    expect(similar.length).toBeLessThanOrEqual(8);
    expect(similar.every((title) => known.has(title.slug))).toBe(true);

    const page = await closed.getTitles({ pageSize: 500 });
    expect(page.totalItems).toBe(known.size);
    expect(page.items.every((title) => known.has(title.slug))).toBe(true);
    const series = await closed.getTitles({ type: "series", sort: "name", pageSize: 5, page: 2 });
    expect(series.items.every((title) => title.type === "series")).toBe(true);
    expect(series.page).toBe(2);
  });

  it("se usa solo con TMDB en el sitio estático", () => {
    const env = { TMDB_API_KEY: "clave" };
    expect(createContentProvider(env, { staticExport: true })).toBeInstanceOf(
      ClosedCatalogProvider,
    );
    expect(createContentProvider(env, { staticExport: false })).toBeInstanceOf(TmdbContentProvider);
    expect(createContentProvider({}, { staticExport: true })).toBeInstanceOf(MockContentProvider);
  });
});
