import { describe, expect, it } from "vitest";

import { MockContentProvider, type TitleSummary } from "@/lib/content";
import { catalog } from "@/lib/content/mock/catalog";
import {
  episodeLabel,
  formatRemaining,
  genreAffinity,
  getDemoActivity,
  recommend,
  remainingMinutes,
  watchProgress,
} from "@/lib/library";

const provider = new MockContentProvider();

const summary = (slug: string, genres: string[], score = 7): TitleSummary => ({
  id: slug,
  slug,
  type: "movie",
  name: slug,
  year: 2026,
  maturity: "ATP",
  genres,
  palette: ["#7b5cff", "#e040fb", "#22d3ee"],
  images: { poster: "", backdrop: "", logo: null, depthMap: null },
  qualities: [],
  score,
  isNew: false,
  isKids: false,
  previewUrl: null,
});

describe("progreso", () => {
  it("calcula avance y minutos restantes", () => {
    const entry = { durationMinutes: 50, positionMinutes: 27 };
    expect(watchProgress(entry)).toBeCloseTo(0.54);
    expect(remainingMinutes(entry)).toBe(23);
    expect(watchProgress({ durationMinutes: 0, positionMinutes: 5 })).toBe(0);
  });

  it.each([
    [1, "Falta 1 min"],
    [23, "Faltan 23 min"],
    [60, "Faltan 1 h"],
    [65, "Faltan 1 h 5 min"],
  ])("%i min → %s", (minutes, text) => {
    expect(formatRemaining(minutes)).toBe(text);
  });

  it("en inglés", () => {
    expect(formatRemaining(1, "en")).toBe("1 min left");
    expect(formatRemaining(65, "en")).toBe("1 h 5 min left");
  });

  it("etiqueta de episodio", () => {
    expect(episodeLabel({ season: 2, number: 5, name: "x" })).toBe("T2 · E5");
    expect(episodeLabel({ season: 2, number: 5, name: "x" }, "en")).toBe("S2 · E5");
    expect(episodeLabel(null)).toBe("");
  });
});

describe("recomendaciones", () => {
  it("lo visto más reciente pesa más", () => {
    const affinity = genreAffinity([summary("a", ["drama"]), summary("b", ["comedia", "drama"])]);
    expect(affinity.get("drama")).toBeCloseTo(1.5);
    expect(affinity.get("comedia")).toBeCloseTo(0.5);
  });

  it("ordena por afinidad, excluye lo visto y respeta el límite", () => {
    const history = [summary("visto", ["terror"])];
    const candidates = [
      summary("comedia", ["comedia"]),
      summary("terror-1", ["terror"]),
      summary("visto", ["terror"]),
      summary("terror-2", ["terror", "misterio"], 9),
    ];
    const slugs = recommend(history, candidates, 2).map((title) => title.slug);
    expect(slugs).toEqual(["terror-2", "terror-1"]);
  });
});

describe("perfil demo", () => {
  it("siempre tiene los mismos títulos a medio ver", async () => {
    const first = await getDemoActivity(provider);
    const second = await getDemoActivity(provider);
    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThanOrEqual(4);
    for (const entry of first) {
      expect(entry.positionMinutes).toBeGreaterThan(0);
      expect(entry.positionMinutes).toBeLessThan(entry.durationMinutes);
      expect(entry.episode === null).toBe(entry.title.type !== "series");
    }
  });
});

describe("listas del dispositivo", () => {
  it("agrega al principio, quita y persiste", async () => {
    const { libraryItems, resetLibraryCache, toggleInLibrary, LIBRARY_KEYS } =
      await import("@/lib/library/store");
    window.localStorage.clear();
    resetLibraryCache();
    expect(toggleInLibrary("myList", "brillo")).toBe(true);
    expect(toggleInLibrary("myList", "escarcha")).toBe(true);
    expect(libraryItems("myList")).toEqual(["escarcha", "brillo"]);
    expect(toggleInLibrary("myList", "brillo")).toBe(false);
    expect(JSON.parse(window.localStorage.getItem(LIBRARY_KEYS.myList)!)).toEqual(["escarcha"]);
    resetLibraryCache();
    expect(libraryItems("myList")).toEqual(["escarcha"]);
    expect(libraryItems("reminders")).toEqual([]);
  });

  it("reordena, mueve y recuerda búsquedas", async () => {
    const store = await import("@/lib/library/store");
    window.localStorage.clear();
    store.resetLibraryCache();
    for (const slug of ["a", "b", "c"]) store.toggleInLibrary("myList", slug);
    expect(store.libraryItems("myList")).toEqual(["c", "b", "a"]);
    store.reorderLibrary("myList", ["a", "c", "x"]);
    expect(store.libraryItems("myList")).toEqual(["a", "c", "b"]);
    store.moveInLibrary("myList", "b", -1);
    expect(store.libraryItems("myList")).toEqual(["a", "b", "c"]);
    store.moveInLibrary("myList", "a", -1);
    expect(store.libraryItems("myList")).toEqual(["a", "b", "c"]);

    for (let i = 0; i < 10; i++) store.rememberSearch(`busqueda ${i}`);
    store.rememberSearch("BUSQUEDA 3");
    const recent = store.libraryItems("recentSearches");
    expect(recent).toHaveLength(store.RECENT_SEARCHES_MAX);
    expect(recent[0]).toBe("BUSQUEDA 3");
    expect(recent.filter((item) => item.toLowerCase() === "busqueda 3")).toHaveLength(1);
    store.rememberSearch("   ");
    expect(store.libraryItems("recentSearches")[0]).toBe("BUSQUEDA 3");
  });

  it("reordena una lista filtrada sin mover al resto", async () => {
    const { mergeOrder } = await import("@/lib/library/store");
    expect(mergeOrder(["a", "b", "c", "d", "e"], ["d", "b"])).toEqual(["a", "d", "c", "b", "e"]);
    expect(mergeOrder(["a", "b"], ["x", "b"])).toEqual(["a", "b"]);
    expect(mergeOrder(["a", "b"], [])).toEqual(["a", "b"]);
  });

  it("guarda la tarjeta del título al agregarlo", async () => {
    const store = await import("@/lib/library/store");
    window.localStorage.clear();
    store.resetLibraryCache();
    const title = catalog()[0]!.title;
    store.toggleInLibrary("myList", title.slug, title);
    store.resetLibraryCache();
    expect(store.rememberedTitle(title.slug)?.name).toBe(title.name);
  });

  it("ignora datos corruptos", async () => {
    const { libraryItems, resetLibraryCache, LIBRARY_KEYS } = await import("@/lib/library/store");
    window.localStorage.setItem(LIBRARY_KEYS.reminders, "{no es json");
    resetLibraryCache();
    expect(libraryItems("reminders")).toEqual([]);
  });
});
