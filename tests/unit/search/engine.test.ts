import { describe, expect, it } from "vitest";

import { MockContentProvider } from "@/lib/content";
import { GENRES } from "@/lib/content/mock/genres";
import {
  createSearchEngine,
  editDistance,
  filtersFromParams,
  normalize,
  searchParamsFor,
} from "@/lib/search";
import { buildSearchIndex } from "@/lib/search/build";

const genreNames = Object.fromEntries(GENRES.map((genre) => [genre.id, genre.name]));

async function engine() {
  const docs = await buildSearchIndex(new MockContentProvider());
  return { docs, engine: createSearchEngine(docs, genreNames) };
}

describe("normalización", () => {
  it("saca tildes, signos y mayúsculas", () => {
    expect(normalize("¡Código  Aurora!")).toBe("codigo aurora");
    expect(normalize("Niñez")).toBe("ninez");
  });

  it("mide la distancia de edición con transposiciones y corta en el máximo", () => {
    expect(editDistance("aurora", "aurora")).toBe(0);
    expect(editDistance("auorra", "aurora")).toBe(1);
    expect(editDistance("brilo", "brillo")).toBe(1);
    expect(editDistance("abc", "xyzxyz", 2)).toBe(3);
  });
});

describe("índice de búsqueda", () => {
  it("incluye todo el catálogo con elenco, idiomas y popularidad", async () => {
    const { docs } = await engine();
    expect(docs).toHaveLength(120);
    expect(docs.every((doc) => doc.people.length > 0 && doc.audio.includes("es"))).toBe(true);
  });
});

describe("buscar", () => {
  it("encuentra por nombre, sin tildes y con un error de tipeo", async () => {
    const { engine: e } = await engine();
    expect(e.search("distrito neon")[0]?.doc.slug).toBe("distrito-neon");
    expect(e.search("DISTRITO NEÓN")[0]?.doc.slug).toBe("distrito-neon");
    expect(e.search("distrto")[0]?.doc.slug).toBe("distrito-neon");
    expect(e.search("dist")[0]?.doc.slug).toBe("distrito-neon");
  });

  it("encuentra por integrante del elenco y por género", async () => {
    const { docs, engine: e } = await engine();
    const person = docs[10]!.people[0]!;
    const hit = e.search(person).find((h) => h.doc.slug === docs[10]!.slug);
    expect(hit?.matched).toBe("person");
    const comedies = e.search("comedia");
    expect(comedies.length).toBeGreaterThan(0);
    expect(comedies.every((h) => h.doc.genres.includes("comedia") || h.matched !== "genre")).toBe(
      true,
    );
  });

  it("aplica filtros de tipo, década, idioma y kids", async () => {
    const { engine: e } = await engine();
    const series = e.search("", { type: "series" });
    expect(series.length).toBeGreaterThan(0);
    expect(series.every((h) => h.doc.type === "series")).toBe(true);
    expect(
      e.search("", { decade: 2010 }).every((h) => h.doc.year >= 2010 && h.doc.year < 2020),
    ).toBe(true);
    expect(e.search("", { audio: "en" }).every((h) => h.doc.audio.includes("en"))).toBe(true);
    expect(e.search("", { kids: true }).every((h) => h.doc.isKids)).toBe(true);
  });

  it("sin texto ordena por popularidad y nada raro no encuentra nada", async () => {
    const { engine: e } = await engine();
    const all = e.search("", {}, 10);
    expect(all.map((h) => h.doc.popularity)).toEqual(
      [...all.map((h) => h.doc.popularity)].sort((a, b) => b - a),
    );
    expect(e.search("zzqxw")).toEqual([]);
  });

  it("sugiere títulos, personas y géneros", async () => {
    const { engine: e } = await engine();
    expect(e.suggest("distr")[0]).toEqual({
      kind: "title",
      label: "Distrito Neón",
      slug: "distrito-neon",
    });
    expect(e.suggest("terr").some((s) => s.kind === "genre" && s.slug === "terror")).toBe(true);
    expect(e.suggest("")).toEqual([]);
  });
});

describe("URL de la búsqueda", () => {
  it("lee los filtros y descarta valores inválidos", () => {
    const params = new URLSearchParams("q=x&genre=drama&type=movie&decade=2010&audio=en");
    expect(filtersFromParams(params)).toEqual({
      genre: "drama",
      type: "movie",
      decade: 2010,
      audio: "en",
    });
    expect(filtersFromParams(new URLSearchParams("type=podcast&decade=abc"))).toEqual({
      genre: undefined,
      type: undefined,
      decade: undefined,
      audio: undefined,
    });
  });

  it("escribe solo lo que tiene valor y vuelve a leerse igual", () => {
    const filters = { genre: "comedia", decade: 2000 };
    const url = searchParamsFor("  la casa ", filters, "/search");
    expect(url).toBe("?q=la+casa&genre=comedia&decade=2000");
    expect(filtersFromParams(new URLSearchParams(url))).toMatchObject(filters);
    expect(searchParamsFor("", {}, "/search")).toBe("/search");
  });
});
