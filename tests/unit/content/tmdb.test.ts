// @vitest-environment node
import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  MockContentProvider,
  TMDB_ATTRIBUTION,
  TmdbContentProvider,
  createContentProvider,
  titleSchema,
} from "@/lib/content";
import { TmdbClient, TmdbError, cacheKey, tmdbImage } from "@/lib/content/tmdb/client";
import { mapTmdbGenres, toTmdbGenre } from "@/lib/content/tmdb/genres";
import {
  interleave,
  mapCertification,
  parseTmdbSlug,
  pickLogo,
  tmdbSlug,
} from "@/lib/content/tmdb/provider";

const NOW = new Date("2026-12-07T12:00:00Z");

type Routes = Record<string, unknown>;

/** fetch falso: responde según el path de la API; lo demás es 404. Guarda cada pedido. */
function fakeFetch(routes: Routes) {
  const calls: { url: URL; headers: Record<string, string> }[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    const path = url.pathname.replace(/^\/3/, "");
    const body = routes[path];
    if (body === undefined) return new Response("{}", { status: 404 });
    return Response.json(body);
  };
  return { fetcher, calls };
}

const item = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Película ${id}`,
  overview: "Sinopsis",
  poster_path: `/p${id}.jpg`,
  backdrop_path: `/b${id}.jpg`,
  genre_ids: [878, 18],
  release_date: "2024-05-10",
  vote_average: 7.46,
  popularity: 50,
  ...extra,
});

const page = (results: unknown[]) => ({
  page: 1,
  results,
  total_pages: 3,
  total_results: 60,
});

const MOVIE = {
  ...item(603, { title: "Ciudad de cristal", tagline: "Todo brilla" }),
  genres: [
    { id: 878, name: "Ciencia ficción" },
    { id: 28, name: "Acción" },
  ],
  runtime: 136,
  credits: { cast: [{ name: "Ana Pérez", character: "Luz" }] },
  videos: {
    results: [
      { key: "clip", site: "YouTube", type: "Featurette" },
      { key: "abc123", site: "YouTube", type: "Trailer" },
    ],
  },
  images: { logos: [{ file_path: "/logo603.png", iso_639_1: "en", aspect_ratio: 3.2 }] },
  release_dates: {
    results: [
      { iso_3166_1: "US", release_dates: [{ certification: "R" }] },
      { iso_3166_1: "AR", release_dates: [{ certification: "" }, { certification: "16" }] },
    ],
  },
};

const TV = {
  id: 1399,
  name: "Reinos del sur",
  overview: "Una saga",
  poster_path: null,
  backdrop_path: "/tvb.jpg",
  genre_ids: [],
  genres: [{ id: 10765, name: "Sci-Fi & Fantasy" }],
  first_air_date: "2020-04-01",
  vote_average: 8.4,
  popularity: 300,
  number_of_seasons: 2,
  episode_run_time: [50],
  seasons: [
    { season_number: 0, name: "Especiales" },
    { season_number: 1, name: "Temporada 1" },
    { season_number: 2, name: "Temporada 2" },
  ],
  content_ratings: { results: [{ iso_3166_1: "AR", rating: "+13" }] },
};

const season = (n: number) => ({
  id: 9000 + n,
  season_number: n,
  name: `Temporada ${n}`,
  episodes: [
    { id: n * 100 + 1, episode_number: 1, name: "Uno", runtime: null, still_path: "/s.jpg" },
    { id: n * 100 + 2, episode_number: 2, name: "Dos", runtime: 61, still_path: null },
  ],
});

function provider(routes: Routes) {
  const fake = fakeFetch(routes);
  const tmdb = new TmdbContentProvider({
    apiKey: "clave-v3",
    fetcher: fake.fetcher,
    extractPalettes: false,
    now: () => NOW,
  });
  return { tmdb, calls: fake.calls };
}

describe("helpers TMDB", () => {
  it("slugs con id estable, ida y vuelta", () => {
    expect(tmdbSlug("movie", 603, "Ciudad de Cristal")).toBe("pelicula-603-ciudad-de-cristal");
    expect(tmdbSlug("tv", 7, "¡¿?!")).toBe("serie-7-titulo");
    expect(parseTmdbSlug("serie-1399-reinos-del-sur")).toEqual({ media: "tv", id: 1399 });
    expect(parseTmdbSlug("pelicula-12")).toEqual({ media: "movie", id: 12 });
    expect(parseTmdbSlug("ecos-de-neon")).toBeNull();
  });

  it("calificaciones argentinas", () => {
    expect(mapCertification("ATP")).toBe("ATP");
    expect(mapCertification("+13")).toBe("+13");
    expect(mapCertification("16")).toBe("+16");
    expect(mapCertification("18")).toBe("+18");
    expect(mapCertification("")).toBeNull();
    expect(mapCertification("NR")).toBeNull();
  });

  it("géneros en ambos sentidos", () => {
    expect(mapTmdbGenres([10759, 28, 99999])).toEqual(["accion", "aventura"]);
    expect(toTmdbGenre("terror", "movie")).toBe(27);
    expect(toTmdbGenre("terror", "tv")).toBeUndefined();
    expect(toTmdbGenre("fantasia", "tv")).toBe(10765);
  });

  it("intercala listas de distinto largo", () => {
    expect(
      interleave([
        [1, 3, 5, 6],
        [2, 4],
      ]),
    ).toEqual([1, 2, 3, 4, 5, 6]);
    expect(interleave([])).toEqual([]);
  });

  it("URLs de imagen", () => {
    expect(tmdbImage("/x.jpg", "w500")).toBe("https://image.tmdb.org/t/p/w500/x.jpg");
    expect(tmdbImage(null, "w500")).toBeNull();
  });
});

describe("TmdbClient", () => {
  it("clave v3 como parámetro y token v4 como Bearer", async () => {
    const v3 = fakeFetch({ "/genre/movie/list": { genres: [] } });
    await new TmdbClient({ apiKey: "abc", fetcher: v3.fetcher }).get(
      "/genre/movie/list",
      z.object({ genres: z.array(z.unknown()) }),
    );
    expect(v3.calls[0]?.url.searchParams.get("api_key")).toBe("abc");
    expect(v3.calls[0]?.url.searchParams.get("language")).toBe("es-MX");
    expect(v3.calls[0]?.headers.authorization).toBeUndefined();

    const v4 = fakeFetch({});
    const client = new TmdbClient({ apiKey: "eyJtoken", language: "es-ES", fetcher: v4.fetcher });
    await expect(client.find("/movie/1", titleSchema)).resolves.toBeNull();
    expect(v4.calls[0]?.headers.authorization).toBe("Bearer eyJtoken");
    expect(v4.calls[0]?.url.searchParams.has("api_key")).toBe(false);
    expect(v4.calls[0]?.url.searchParams.get("language")).toBe("es-ES");
  });

  it("propaga errores que no son 404", async () => {
    const fetcher: typeof fetch = async () => new Response("", { status: 401 });
    const client = new TmdbClient({ apiKey: "mala", fetcher });
    await expect(client.find("/movie/1", titleSchema)).rejects.toBeInstanceOf(TmdbError);
  });
});

describe("TmdbContentProvider", () => {
  it("declara la atribución de TMDB", () => {
    expect(provider({}).tmdb.attribution).toBe(TMDB_ATTRIBUTION);
    expect(TMDB_ATTRIBUTION.notice).toMatch(/no está avalado ni certificado por TMDB/);
  });

  it("mapea el detalle de una película", async () => {
    const { tmdb, calls } = provider({ "/movie/603": MOVIE });
    const title = await tmdb.getTitle("pelicula-603-ciudad-de-cristal");
    expect(title).not.toBeNull();
    titleSchema.parse(title);
    expect(title).toMatchObject({
      id: "tmdb-movie-603",
      type: "movie",
      name: "Ciudad de cristal",
      tagline: "Todo brilla",
      maturity: "+16",
      genres: ["ciencia-ficcion", "accion"],
      durationMinutes: 136,
      seasonCount: 0,
      score: 7.5,
      releaseDate: "2024-05-10",
      trailerUrl: "https://www.youtube.com/watch?v=abc123",
      comingSoon: false,
      cast: [{ name: "Ana Pérez", role: "Luz" }],
    });
    expect(title?.images.poster).toBe("https://image.tmdb.org/t/p/w500/p603.jpg");
    expect(title?.images.logo).toBe("https://image.tmdb.org/t/p/w500/logo603.png");
    expect(title?.streamUrl).toMatch(/^https:\/\//);
    expect(calls[0]?.url.searchParams.get("append_to_response")).toContain("credits");
  });

  it("mapea una serie y sus temporadas (sin especiales)", async () => {
    const { tmdb } = provider({
      "/tv/1399": TV,
      "/tv/1399/season/1": season(1),
      "/tv/1399/season/2": season(2),
    });
    const title = await tmdb.getTitle("serie-1399-reinos-del-sur");
    expect(title).toMatchObject({ type: "series", maturity: "+13", seasonCount: 2 });
    expect(title?.genres).toEqual(["ciencia-ficcion", "fantasia"]);
    // Sin póster en TMDB: arte de reemplazo propio.
    expect(title?.images.poster).toBe("/content/placeholder-poster.svg");

    const seasons = await tmdb.getSeasons("serie-1399-reinos-del-sur");
    expect(seasons.map((s) => s.number)).toEqual([1, 2]);
    expect(seasons[0]?.episodes[0]).toMatchObject({ durationMinutes: 50, number: 1 });
    expect(seasons[0]?.episodes[1]).toMatchObject({ durationMinutes: 61, still: null });
    expect(await tmdb.getSeasons("pelicula-603-x")).toEqual([]);
  });

  it("títulos inexistentes o slugs ajenos devuelven null", async () => {
    const { tmdb, calls } = provider({});
    expect(await tmdb.getTitle("pelicula-1-no-esta")).toBeNull();
    expect(await tmdb.getTitle("ecos-de-neon")).toBeNull();
    expect(calls).toHaveLength(1);
  });

  it("descubre películas y series intercaladas con los filtros traducidos", async () => {
    const { tmdb, calls } = provider({
      "/discover/movie": page([item(1), item(2)]),
      "/discover/tv": page([{ ...TV, poster_path: "/tv.jpg", genre_ids: [10765] }]),
    });
    const result = await tmdb.getTitles({ genre: "fantasia", kids: true });
    expect(result.items.map((t) => t.id)).toEqual(["tmdb-movie-1", "tmdb-tv-1399", "tmdb-movie-2"]);
    expect(result.totalItems).toBe(120);
    const movie = calls.find((c) => c.url.pathname.endsWith("/discover/movie"));
    const tv = calls.find((c) => c.url.pathname.endsWith("/discover/tv"));
    expect(movie?.url.searchParams.get("with_genres")).toBe("14,10751");
    expect(tv?.url.searchParams.get("with_genres")).toBe("10765,10762");
    expect(movie?.url.searchParams.get("primary_release_date.lte")).toBe("2026-12-07");
  });

  it("omite el medio que no tiene el género pedido y no tiene especiales", async () => {
    const { tmdb, calls } = provider({ "/discover/movie": page([item(1)]) });
    const result = await tmdb.getTitles({ genre: "terror" });
    expect(result.items).toHaveLength(1);
    expect(calls.every((c) => !c.url.pathname.includes("/tv"))).toBe(true);
    expect((await tmdb.getTitles({ type: "special" })).items).toEqual([]);
  });

  it("busca descartando personas", async () => {
    const { tmdb } = provider({
      "/search/multi": page([
        { ...item(5), media_type: "movie" },
        { id: 77, media_type: "person", name: "Alguien" },
        { ...TV, media_type: "tv", poster_path: "/tv.jpg", genre_ids: [] },
        { ...item(6), media_type: "movie", poster_path: null },
      ]),
    });
    const results = await tmdb.search("algo");
    // Las personas y los títulos sin póster no se muestran.
    expect(results.map((t) => t.type)).toEqual(["movie", "series"]);
    expect(await tmdb.search("  ")).toEqual([]);
  });

  it("los rails vacíos no se muestran", async () => {
    const { tmdb } = provider({ "/trending/all/day": page([item(1)]) });
    await expect(tmdb.getHomeRails()).rejects.toBeInstanceOf(TmdbError);
    const full = provider(
      Object.fromEntries(
        [
          "/trending/all/day",
          "/trending/all/week",
          "/movie/now_playing",
          "/tv/popular",
          "/discover/movie",
          "/movie/top_rated",
          "/movie/upcoming",
        ].map((path) => [path, page(path === "/movie/upcoming" ? [] : [item(1), item(2)])]),
      ),
    );
    const rails = await full.tmdb.getHomeRails();
    expect(rails.map((r) => r.id)).not.toContain("coming-soon");
    expect(rails[0]?.kind).toBe("top10");
  });

  it("el billboard usa las tendencias con fondo y, si no hay, el mock", async () => {
    const { tmdb } = provider({
      "/trending/all/week": page([item(7, { backdrop_path: null }), item(603)]),
      "/movie/603": MOVIE,
    });
    const billboard = await tmdb.getBillboard(3);
    expect(billboard.map((title) => title.name)).toEqual(["Ciudad de cristal"]);

    const empty = provider({ "/trending/all/week": page([]) });
    expect((await empty.tmdb.getBillboard(2)).length).toBe(2);
  });

  it("delega la TV en vivo en el proveedor mock", async () => {
    const { tmdb, calls } = provider({});
    const channels = await tmdb.getChannels();
    expect(channels).toHaveLength(20);
    const schedule = await tmdb.getSchedule(channels[0]!.slug, {
      from: NOW,
      to: new Date(NOW.getTime() + 3_600_000),
    });
    expect(schedule.length).toBeGreaterThan(0);
    expect(calls).toHaveLength(0);
  });
});

describe("createContentProvider", () => {
  it("sin variables usa el mock", () => {
    expect(createContentProvider({})).toBeInstanceOf(MockContentProvider);
  });

  it("con clave de TMDB usa TMDB, salvo que se fuerce el mock", () => {
    expect(createContentProvider({ TMDB_API_KEY: "k" })).toBeInstanceOf(TmdbContentProvider);
    expect(createContentProvider({ TMDB_API_KEY: "k", CONTENT_PROVIDER: "mock" }).id).toBe("mock");
  });

  it("CONTENT_PROVIDER=tmdb sin clave falla con un mensaje claro", () => {
    expect(() => createContentProvider({ CONTENT_PROVIDER: "tmdb" })).toThrow(/TMDB_API_KEY/);
  });

  it("con snapshot usa TMDB sin clave, pero grabarlo exige la clave", () => {
    expect(createContentProvider({ TMDB_SNAPSHOT: "content/tmdb" }).id).toBe("tmdb");
    expect(() =>
      createContentProvider({ TMDB_SNAPSHOT: "content/tmdb", TMDB_SNAPSHOT_RECORD: "1" }),
    ).toThrow(/TMDB_API_KEY/);
  });
});

describe("TmdbClient: snapshot", () => {
  const schema = z.object({ ok: z.boolean() });

  async function tempDir() {
    const { mkdtemp } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    return mkdtemp(join(tmpdir(), "tmdb-snapshot-"));
  }

  it("la clave de cache no depende de la clave de la API ni de la fecha del día", () => {
    expect(
      cacheKey(
        "https://x/3/discover/movie?language=es-MX&api_key=abc&page=1&primary_release_date.lte=2026-12-07",
      ),
    ).toBe("https://x/3/discover/movie?language=es-MX&page=1&primary_release_date.lte=today");
    expect(cacheKey("https://x/3/movie/1?language=es-MX&api_key=abc")).toBe(
      "https://x/3/movie/1?language=es-MX",
    );
  });

  it("graba podado por el schema y después se lee sin clave ni red", async () => {
    const dir = await tempDir();
    let calls = 0;
    const fetcher: typeof fetch = async () => {
      calls++;
      return Response.json({ ok: true, sobra: "x".repeat(50) });
    };
    const recorder = new TmdbClient({ apiKey: "k", fetcher, snapshot: { dir, mode: "record" } });
    await recorder.get("/discover/movie", schema, { "primary_release_date.lte": "2026-12-07" });
    await recorder.remember("aura:p", async () => ({ hue: 3 }));
    const reader = new TmdbClient({ fetcher, snapshot: { dir, mode: "read" } });
    // Al día siguiente, la misma lista sale del snapshot.
    await expect(
      reader.get("/discover/movie", schema, { "primary_release_date.lte": "2026-12-08" }),
    ).resolves.toEqual({ ok: true });
    await expect(reader.remember("aura:p", async () => ({ hue: 9 }))).resolves.toEqual({ hue: 3 });
    expect(calls).toBe(1);
    const { readdir, readFile, rm } = await import("node:fs/promises");
    const files = await readdir(dir);
    const stored = await Promise.all(files.map((f) => readFile(`${dir}/${f}`, "utf8")));
    expect(stored.join("")).not.toContain("sobra");
    // Lo que no está en el snapshot, sin clave, es un 404: `find` devuelve null.
    await expect(reader.find("/movie/99", schema)).resolves.toBeNull();
    await expect(reader.get("/movie/99", schema)).rejects.toBeInstanceOf(TmdbError);
    expect(calls).toBe(1);
    await rm(dir, { recursive: true });
  });

  it("en modo lectura no escribe en el snapshot", async () => {
    const dir = await tempDir();
    const fetcher: typeof fetch = async () => Response.json({ ok: true });
    await new TmdbClient({ apiKey: "k", fetcher, snapshot: { dir, mode: "read" } }).get(
      "/x",
      schema,
    );
    const { readdir, rm } = await import("node:fs/promises");
    expect(await readdir(dir)).toEqual([]);
    await rm(dir, { recursive: true });
  });
});

describe("pickLogo", () => {
  it("prefiere español, después inglés o sin idioma, y descarta los verticales", () => {
    expect(
      pickLogo([
        { file_path: "/en.png", iso_639_1: "en", aspect_ratio: 3 },
        { file_path: "/alto.png", iso_639_1: "es", aspect_ratio: 0.8 },
        { file_path: "/es.png", iso_639_1: "es", aspect_ratio: 2.5 },
      ]),
    ).toBe("/es.png");
    expect(pickLogo([{ file_path: "/null.png", iso_639_1: null, aspect_ratio: 2 }])).toBe(
      "/null.png",
    );
    expect(pickLogo([])).toBeNull();
    expect(pickLogo()).toBeNull();
  });
});

describe("TmdbClient: cache y reintentos", () => {
  const schema = z.object({ ok: z.boolean() });

  it("no repite pedidos iguales y reintenta los 429 respetando Retry-After", async () => {
    let calls = 0;
    const fetcher: typeof fetch = async () => {
      calls++;
      if (calls === 1) {
        return new Response("{}", { status: 429, headers: { "retry-after": "0" } });
      }
      return Response.json({ ok: true });
    };
    const client = new TmdbClient({ apiKey: "k", fetcher, retryDelayMs: 0 });
    await expect(client.get("/x", schema)).resolves.toEqual({ ok: true });
    await expect(client.get("/x", schema)).resolves.toEqual({ ok: true });
    expect(calls).toBe(2);
  });

  it("después de los reintentos falla con TmdbError y no cachea el error", async () => {
    let calls = 0;
    const fetcher: typeof fetch = async () => {
      calls++;
      return new Response("{}", { status: calls <= 4 ? 503 : 200 });
    };
    const client = new TmdbClient({ apiKey: "k", fetcher, retryDelayMs: 0 });
    await expect(client.get("/y", z.object({}))).rejects.toBeInstanceOf(TmdbError);
    expect(calls).toBe(4);
    await expect(client.get("/y", z.object({}))).resolves.toEqual({});
  });

  it("limita los pedidos simultáneos", async () => {
    let active = 0;
    let peak = 0;
    const fetcher: typeof fetch = async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active--;
      return Response.json({ ok: true });
    };
    const client = new TmdbClient({ apiKey: "k", fetcher, concurrency: 2 });
    await Promise.all(Array.from({ length: 6 }, (_, i) => client.get(`/z${i}`, schema)));
    expect(peak).toBe(2);
  });

  it("cachea en disco sin la clave en el nombre del archivo", async () => {
    const { mkdtemp, readdir, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = await mkdtemp(join(tmpdir(), "tmdb-cache-"));
    let calls = 0;
    const fetcher: typeof fetch = async () => {
      calls++;
      return Response.json({ ok: true });
    };
    await new TmdbClient({ apiKey: "clave-a", fetcher, cacheDir: dir }).get("/w", schema);
    // Otro proceso (otro worker del build) con otra clave lee lo mismo del disco.
    await new TmdbClient({ apiKey: "clave-b", fetcher, cacheDir: dir }).get("/w", schema);
    expect(calls).toBe(1);
    const files = await readdir(dir);
    expect(files).toHaveLength(1);
    expect(files[0]).not.toContain("clave");
    expect(
      await new TmdbClient({ apiKey: "k", fetcher, cacheDir: dir }).remember(
        "aura:x",
        async () => 7,
      ),
    ).toBe(7);
    await rm(dir, { recursive: true });
  });

  it("usa otra URL base para la API y las imágenes", () => {
    const client = new TmdbClient({
      apiKey: "k",
      apiUrl: "http://localhost:9999/3/",
      imagesUrl: "http://localhost:9999/img",
    });
    expect(client.url("/movie/1")).toMatch(/^http:\/\/localhost:9999\/3\/movie\/1\?/);
    expect(client.image("/p.jpg", "w500")).toBe("http://localhost:9999/img/w500/p.jpg");
  });
});
