import { DEFAULT_AURA, type AuraPalette } from "@/lib/aura/extract";
import { auraFromUrl } from "@/lib/aura/server";
import { DEFAULT_LOCALE, LOCALE_TAGS, type Locale } from "@/lib/i18n/locales";

import { localizedGenres } from "../mock/genres";
import { MockContentProvider } from "../mock/provider";
import { slugify } from "../mock/random";
import { demoStream } from "../mock/streams";
import type {
  Attribution,
  Channel,
  ContentProvider,
  Genre,
  Maturity,
  Page,
  Program,
  Rail,
  Season,
  TimeRange,
  Title,
  TitleQuery,
  TitleSummary,
} from "../types";
import { TmdbClient, type TmdbClientOptions } from "./client";
import { mapTmdbGenres, TMDB_KIDS_GENRES, toTmdbGenre } from "./genres";
import {
  tmdbMovieSchema,
  tmdbPageSchema,
  tmdbSeasonSchema,
  tmdbTvSchema,
  type TmdbListItem,
  type TmdbMovie,
  type TmdbTv,
} from "./schemas";

export const TMDB_ATTRIBUTION: Attribution = {
  name: "TMDB",
  notice: "Este producto usa la API de TMDB, pero no está avalado ni certificado por TMDB.",
  url: "https://www.themoviedb.org",
};

/** El aviso que TMDB exige, en el idioma de la interfaz. */
export function tmdbAttribution(locale: Locale): Attribution {
  return locale === "en"
    ? {
        ...TMDB_ATTRIBUTION,
        notice: "This product uses the TMDB API but is not endorsed or certified by TMDB.",
      }
    : TMDB_ATTRIBUTION;
}

const RAIL_TITLES = {
  es: {
    top10: "Top 10 de hoy",
    new: "Nuevos estrenos",
    trending: "Tendencias de la semana",
    series: "Series populares",
    scifi: "Ciencia ficción",
    topRated: "Las mejor puntuadas",
    comedy: "Para reírse un rato",
    kids: "Para toda la familia",
    documentary: "Historias reales",
    soon: "Próximamente",
    untitled: "Sin título",
  },
  en: {
    top10: "Today's Top 10",
    new: "New releases",
    trending: "Trending this week",
    series: "Popular series",
    scifi: "Science fiction",
    topRated: "Top rated",
    comedy: "For a good laugh",
    kids: "For the whole family",
    documentary: "True stories",
    soon: "Coming soon",
    untitled: "Untitled",
  },
} as const;

type Media = "movie" | "tv";

/** Slug estable con el id de TMDB: "pelicula-603-matrix", "serie-1399-...". */
export function tmdbSlug(media: Media, id: number, name: string): string {
  return `${media === "movie" ? "pelicula" : "serie"}-${id}-${slugify(name) || "titulo"}`;
}

export function parseTmdbSlug(slug: string): { media: Media; id: number } | null {
  const match = /^(pelicula|serie)-(\d+)(?:-|$)/.exec(slug);
  if (!match?.[1] || !match[2]) return null;
  return { media: match[1] === "pelicula" ? "movie" : "tv", id: Number(match[2]) };
}

/** Calificaciones argentinas de TMDB → escala propia. */
export function mapCertification(value: string | undefined): Maturity | null {
  const rating = value?.trim().toUpperCase();
  if (!rating) return null;
  if (rating === "ATP" || rating === "G" || rating === "0") return "ATP";
  if (rating.includes("13")) return "+13";
  if (rating.includes("16")) return "+16";
  if (rating.includes("18") || rating === "C") return "+18";
  return null;
}

/** Corre `task` sobre cada elemento con a lo sumo `limit` en paralelo. */
async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index] as T);
    }
  });
  await Promise.all(workers);
  return results;
}

/** [a1, a2], [b1, b2] → [a1, b1, a2, b2]. */
export function interleave<T>(lists: readonly (readonly T[])[]): T[] {
  const out: T[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      const item = list[i];
      if (item !== undefined) out.push(item);
    }
  }
  return out;
}

export interface TmdbProviderOptions extends TmdbClientOptions {
  /** Extraer el aura de cada póster (sharp, en servidor). Si es false, usa el aura de marca. */
  extractPalettes?: boolean;
  /** TMDB no tiene TV en vivo: canales y grilla salen de este proveedor (el mock). */
  live?: ContentProvider;
  now?: () => Date;
  /** Arte de reemplazo para títulos sin póster o sin fondo en TMDB. */
  placeholders?: { poster: string; backdrop: string };
  /** Idioma de la interfaz: títulos de los rails, aviso de TMDB y logo preferido. */
  locale?: Locale;
  /**
   * Idioma de los nombres que forman los slugs. Si es otro que `language`, cada lista y cada
   * ficha se piden también en este idioma (salen del snapshot o de la cache) y el slug usa ese
   * nombre: la misma ficha tiene la misma URL en español y en inglés.
   */
  slugLanguage?: string;
}

/** Nombres de una lista para los slugs, por `media:id`. */
type SlugNames = ReadonlyMap<string, string>;

const NO_NAMES: SlugNames = new Map();

function itemName(item: TmdbListItem, media: Media): string | undefined {
  return (media === "movie" ? item.title : item.name) ?? item.title ?? item.name;
}

/** Rutas del arte de reemplazo (en `public/`), sin el base path. */
export const TMDB_PLACEHOLDERS = {
  poster: "/content/placeholder-poster.svg",
  backdrop: "/content/placeholder-backdrop.svg",
} as const;

/** Logos en español, en inglés o sin texto (el pedido es el mismo en los dos idiomas). */
const LOGO_LANGUAGES = "es,en,null";

/**
 * Logo del título para el hero: primero en el idioma de la interfaz, después en el otro o sin
 * idioma. Los muy verticales no entran en el espacio del título y se descartan.
 */
export function pickLogo(
  logos: readonly { file_path: string; iso_639_1?: string | null; aspect_ratio: number }[] = [],
  locale: Locale = DEFAULT_LOCALE,
): string | null {
  const wide = logos.filter((logo) => logo.aspect_ratio >= 1.2);
  const first = locale === "en" ? "en" : "es";
  const rank = (code: string | null | undefined) =>
    code === first ? 0 : code === "es" || code === "en" ? 1 : 2;
  const best = [...wide].sort((a, b) => rank(a.iso_639_1) - rank(b.iso_639_1))[0];
  return best?.file_path ?? null;
}

const NEW_WINDOW_DAYS = 60;
/** Temporadas que se cargan por serie, como máximo (las más recientes). */
export const MAX_SEASONS = 8;
const DAY = 86_400_000;

/** Catálogo real desde TMDB. Los streams son de demostración (TMDB no provee video). */
export class TmdbContentProvider implements ContentProvider {
  readonly id = "tmdb" as const;
  readonly attribution: Attribution;
  private readonly client: TmdbClient;
  private readonly locale: Locale;
  private readonly slugLanguage: string | null;
  private readonly extractPalettes: boolean;
  private readonly live: ContentProvider;
  private readonly now: () => Date;
  private readonly placeholders: { poster: string; backdrop: string };

  constructor(options: TmdbProviderOptions) {
    this.client = new TmdbClient(options);
    this.placeholders = options.placeholders ?? TMDB_PLACEHOLDERS;
    this.extractPalettes = options.extractPalettes ?? true;
    this.live = options.live ?? new MockContentProvider({ now: options.now });
    this.now = options.now ?? (() => new Date());
    this.locale = options.locale ?? DEFAULT_LOCALE;
    this.attribution = tmdbAttribution(this.locale);
    this.slugLanguage =
      options.slugLanguage && options.slugLanguage !== this.client.language
        ? options.slugLanguage
        : null;
  }

  /**
   * Los nombres de una lista en el idioma de los slugs (vacío si es el mismo idioma). Si ese
   * pedido falla, los slugs usan el nombre del idioma pedido: la ficha igual se encuentra
   * (el slug se lee por el id).
   */
  private async slugNames(
    path: string,
    fallback: Media,
    params: Record<string, string | number | boolean | undefined> = {},
  ): Promise<SlugNames> {
    if (!this.slugLanguage) return NO_NAMES;
    try {
      const page = await this.client.get(path, tmdbPageSchema, {
        language: this.slugLanguage,
        ...params,
      });
      const names = new Map<string, string>();
      for (const item of page.results) {
        const media = this.mediaOf(item, fallback);
        const name = media && itemName(item, media);
        if (media && name) names.set(`${media}:${item.id}`, name);
      }
      return names;
    } catch {
      return NO_NAMES;
    }
  }

  private palette(posterPath: string | null | undefined): Promise<AuraPalette> {
    const url = this.client.image(posterPath, "w185");
    if (!this.extractPalettes || !url) return Promise.resolve(DEFAULT_AURA);
    return this.client.remember(`aura:${url}`, () => auraFromUrl(url));
  }

  private mediaOf(item: TmdbListItem, fallback: Media): Media | null {
    if (item.media_type === "person") return null;
    return item.media_type ?? fallback;
  }

  private async summary(
    item: TmdbListItem,
    media: Media,
    slugName?: string,
  ): Promise<TitleSummary> {
    const name = itemName(item, media) ?? RAIL_TITLES[this.locale].untitled;
    const date = (media === "movie" ? item.release_date : item.first_air_date) || "";
    const kids = !item.adult && item.genre_ids.some((id) => TMDB_KIDS_GENRES.has(id));
    const released = Date.parse(date);
    return {
      id: `tmdb-${media}-${item.id}`,
      slug: tmdbSlug(media, item.id, slugName ?? name),
      type: media === "movie" ? "movie" : "series",
      name,
      year: Number(date.slice(0, 4)) || this.now().getFullYear(),
      maturity: item.adult ? "+18" : kids ? "ATP" : "+13",
      genres: mapTmdbGenres(item.genre_ids),
      palette: await this.palette(item.poster_path),
      images: {
        poster: this.client.image(item.poster_path, "w500") ?? this.placeholders.poster,
        backdrop: this.client.image(item.backdrop_path, "w1280") ?? this.placeholders.backdrop,
        logo: null,
        depthMap: null,
      },
      qualities: ["HD"],
      score: Math.round(item.vote_average * 10) / 10,
      isNew:
        Number.isFinite(released) &&
        released <= this.now().getTime() &&
        this.now().getTime() - released < NEW_WINDOW_DAYS * DAY,
      isKids: kids,
      previewUrl: null,
    };
  }

  private async summaries(
    items: readonly TmdbListItem[],
    fallback: Media,
    names: SlugNames = NO_NAMES,
  ): Promise<TitleSummary[]> {
    // En rails y listas solo van títulos con póster: sin arte, la tarjeta no dice nada.
    const usable = items.flatMap((item) => {
      const media = this.mediaOf(item, fallback);
      return media && item.poster_path ? [{ item, media }] : [];
    });
    return mapLimit(usable, 8, ({ item, media }) =>
      this.summary(item, media, names.get(`${media}:${item.id}`)),
    );
  }

  private async list(
    path: string,
    media: Media,
    params?: Record<string, string | number>,
  ): Promise<TitleSummary[]> {
    const [page, names] = await Promise.all([
      this.client.get(path, tmdbPageSchema, params),
      this.slugNames(path, media, params),
    ]);
    return this.summaries(page.results, media, names);
  }

  async getGenres(): Promise<Genre[]> {
    return localizedGenres(this.locale);
  }

  private trailer(videos: TmdbMovie["videos"]): string | null {
    const video = videos?.results.find((v) => v.site === "YouTube" && v.type === "Trailer");
    return video ? `https://www.youtube.com/watch?v=${video.key}` : null;
  }

  private async detail(
    media: Media,
    id: number,
    language?: string,
  ): Promise<{ data: TmdbMovie | TmdbTv; media: Media } | null> {
    if (media === "movie") {
      const data = await this.client.find(`/movie/${id}`, tmdbMovieSchema, {
        language,
        append_to_response: "credits,videos,release_dates,images",
        include_image_language: LOGO_LANGUAGES,
      });
      return data && { data, media };
    }
    const data = await this.client.find(`/tv/${id}`, tmdbTvSchema, {
      language,
      append_to_response: "credits,videos,content_ratings,images",
      include_image_language: LOGO_LANGUAGES,
    });
    return data && { data, media };
  }

  /** El nombre de una ficha en el idioma de los slugs (undefined si es el mismo). */
  private async slugNameOf(media: Media, id: number): Promise<string | undefined> {
    if (!this.slugLanguage) return undefined;
    try {
      const found = await this.detail(media, id, this.slugLanguage);
      return found ? itemName({ ...found.data, genre_ids: [] }, media) : undefined;
    } catch {
      return undefined;
    }
  }

  async getTitle(slug: string): Promise<Title | null> {
    const ref = parseTmdbSlug(slug);
    if (!ref) return null;
    const [found, slugName] = await Promise.all([
      this.detail(ref.media, ref.id),
      this.slugNameOf(ref.media, ref.id),
    ]);
    if (!found) return null;
    const { data, media } = found;
    const base = await this.summary(
      { ...data, genre_ids: data.genres.map((g) => g.id) },
      media,
      slugName,
    );
    const region = this.client.region;
    const certification =
      "release_dates" in data && data.release_dates
        ? data.release_dates.results
            .find((r) => r.iso_3166_1 === region)
            ?.release_dates.map((d) => d.certification)
            .find(Boolean)
        : "content_ratings" in data && data.content_ratings
          ? data.content_ratings.results.find((r) => r.iso_3166_1 === region)?.rating
          : undefined;
    const releaseDate = (media === "movie" ? data.release_date : data.first_air_date) || "";
    const isTv = media === "tv" && "number_of_seasons" in data;
    return {
      ...base,
      images: {
        ...base.images,
        logo: this.client.image(pickLogo(data.images?.logos, this.locale), "w500"),
      },
      maturity: mapCertification(certification) ?? base.maturity,
      tagline: data.tagline || null,
      synopsis: data.overview,
      durationMinutes: "runtime" in data ? (data.runtime ?? null) || null : null,
      seasonCount: isTv ? data.number_of_seasons : 0,
      releaseDate: /^\d{4}-\d{2}-\d{2}$/.test(releaseDate) ? releaseDate : `${base.year}-01-01`,
      cast: (data.credits?.cast ?? []).slice(0, 8).map((person) => ({
        name: person.name,
        role: person.character,
      })),
      // TMDB informa los idiomas hablados, no las pistas de audio ni los subtítulos del
      // servicio: se muestran como audio y el resto queda vacío.
      languages: {
        audio: [
          ...new Set(
            [data.original_language, ...data.spoken_languages.map((l) => l.iso_639_1)].filter(
              (code): code is string => Boolean(code),
            ),
          ),
        ],
        subtitles: [],
        audioDescription: false,
      },
      trailerUrl: this.trailer(data.videos),
      streamUrl: demoStream(ref.id),
      comingSoon: Date.parse(releaseDate) > this.now().getTime(),
      popularity: data.popularity,
    };
  }

  async getTitles(query: TitleQuery = {}): Promise<Page<TitleSummary>> {
    const { type, genre, kids, sort = "popularity", page = 1 } = query;
    if (type === "special") return { items: [], page: 1, totalPages: 1, totalItems: 0 };
    const medias: Media[] =
      type === "movie" ? ["movie"] : type === "series" ? ["tv"] : ["movie", "tv"];
    const today = this.now().toISOString().slice(0, 10);
    const pages = await Promise.all(
      medias.map(async (media) => {
        const genreId = genre ? toTmdbGenre(genre, media) : undefined;
        if (genre && genreId === undefined) return null;
        const kidsGenre = media === "movie" ? 10751 : 10762;
        const withGenres = [genreId, kids ? kidsGenre : undefined]
          .filter((g) => g !== undefined)
          .join(",");
        const dateField = media === "movie" ? "primary_release_date" : "first_air_date";
        const sortBy =
          sort === "newest"
            ? `${dateField}.desc`
            : sort === "score"
              ? "vote_average.desc"
              : "popularity.desc";
        const params = {
          page,
          sort_by: sortBy,
          with_genres: withGenres || undefined,
          [`${dateField}.lte`]: today,
          "vote_count.gte": sort === "score" ? 200 : undefined,
          include_adult: false,
          watch_region: this.client.region,
        };
        const [result, names] = await Promise.all([
          this.client.get(`/discover/${media}`, tmdbPageSchema, params),
          this.slugNames(`/discover/${media}`, media, params),
        ]);
        return { media, result, names };
      }),
    );
    const found = pages.filter((p) => p !== null);
    const lists = await Promise.all(
      found.map(({ media, result, names }) => this.summaries(result.results, media, names)),
    );
    // Películas y series vienen en páginas separadas: se intercalan para no favorecer a ninguna.
    const items = interleave(lists);
    if (sort === "name") {
      items.sort((a, b) => a.name.localeCompare(b.name, LOCALE_TAGS[this.locale]));
    }
    if (sort === "score") items.sort((a, b) => b.score - a.score);
    if (sort === "newest") items.sort((a, b) => b.year - a.year);
    return {
      items,
      page,
      totalPages: Math.max(1, ...found.map(({ result }) => Math.min(result.total_pages, 500))),
      totalItems: found.reduce((n, { result }) => n + result.total_results, 0),
    };
  }

  async getSeasons(slug: string): Promise<Season[]> {
    const ref = parseTmdbSlug(slug);
    if (ref?.media !== "tv") return [];
    const show = await this.client.find(`/tv/${ref.id}`, tmdbTvSchema);
    if (!show) return [];
    // Las últimas temporadas (sin especiales): una serie de 30 temporadas no carga todas.
    const numbers = show.seasons
      .map((s) => s.season_number)
      .filter((n) => n > 0)
      .slice(-MAX_SEASONS);
    const seasons = await mapLimit(numbers, 4, (n) =>
      this.client.get(`/tv/${ref.id}/season/${n}`, tmdbSeasonSchema),
    );
    const fallbackRuntime = show.episode_run_time[0] ?? 45;
    return seasons.map((season) => ({
      id: `tmdb-season-${season.id}`,
      number: season.season_number,
      name: season.name,
      episodes: season.episodes.map((episode) => ({
        id: `tmdb-episode-${episode.id}`,
        number: episode.episode_number,
        name: episode.name,
        synopsis: episode.overview,
        durationMinutes: episode.runtime ?? fallbackRuntime,
        still: this.client.image(episode.still_path, "w780"),
        streamUrl: demoStream(episode.id),
      })),
    }));
  }

  async getSimilar(slug: string, limit = 12): Promise<TitleSummary[]> {
    const ref = parseTmdbSlug(slug);
    if (!ref) return [];
    const items = await this.list(`/${ref.media}/${ref.id}/similar`, ref.media);
    return items.slice(0, limit);
  }

  async getFeatured(): Promise<Title> {
    const page = await this.client.get("/trending/all/week", tmdbPageSchema);
    for (const item of page.results) {
      const media = this.mediaOf(item, "movie");
      if (!media || !item.backdrop_path) continue;
      const title = await this.getTitle(tmdbSlug(media, item.id, (item.title ?? item.name) || ""));
      if (title) return title;
    }
    return this.live.getFeatured();
  }

  async getBillboard(limit = 5): Promise<Title[]> {
    const page = await this.client.get("/trending/all/week", tmdbPageSchema);
    const titles: Title[] = [];
    for (const item of page.results) {
      if (titles.length >= limit) break;
      const media = this.mediaOf(item, "movie");
      if (!media || !item.backdrop_path) continue;
      const title = await this.getTitle(tmdbSlug(media, item.id, (item.title ?? item.name) || ""));
      if (title) titles.push(title);
    }
    return titles.length > 0 ? titles : this.live.getBillboard(limit);
  }

  async getTop10(): Promise<TitleSummary[]> {
    return (await this.list("/trending/all/day", "movie")).slice(0, 10);
  }

  async getHomeRails(): Promise<Rail[]> {
    const region = { region: this.client.region };
    const discover = (media: Media, genre: number) =>
      this.list(`/discover/${media}`, media, { with_genres: genre, sort_by: "popularity.desc" });
    const text = RAIL_TITLES[this.locale];
    const specs: [string, Rail["kind"], string, () => Promise<TitleSummary[]>][] = [
      ["top10", "top10", text.top10, () => this.getTop10()],
      ["new", "new", text.new, () => this.list("/movie/now_playing", "movie", region)],
      ["trending", "trending", text.trending, () => this.list("/trending/all/week", "movie")],
      ["series", "collection", text.series, () => this.list("/tv/popular", "tv")],
      ["genre-ciencia-ficcion", "genre", text.scifi, () => discover("movie", 878)],
      ["top-rated", "collection", text.topRated, () => this.list("/movie/top_rated", "movie")],
      ["genre-comedia", "genre", text.comedy, () => discover("movie", 35)],
      ["kids", "kids", text.kids, () => discover("movie", 10751)],
      ["genre-documental", "genre", text.documentary, () => discover("movie", 99)],
      [
        "coming-soon",
        "coming-soon",
        text.soon,
        () => this.list("/movie/upcoming", "movie", region),
      ],
    ];
    const rails = await Promise.all(
      specs.map(async ([id, kind, title, load]) => ({
        id,
        kind,
        title,
        items: (await load()).slice(0, 20),
      })),
    );
    return rails.filter((rail) => rail.items.length > 0);
  }

  async search(query: string, limit = 20): Promise<TitleSummary[]> {
    if (query.trim().length === 0) return [];
    const params = { query, include_adult: false };
    const [page, names] = await Promise.all([
      this.client.get("/search/multi", tmdbPageSchema, params),
      this.slugNames("/search/multi", "movie", params),
    ]);
    return (await this.summaries(page.results, "movie", names)).slice(0, limit);
  }

  getChannels(): Promise<Channel[]> {
    return this.live.getChannels();
  }

  getSchedule(channelSlug: string, range: TimeRange): Promise<Program[]> {
    return this.live.getSchedule(channelSlug, range);
  }
}
