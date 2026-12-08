import { catalog } from "./catalog";
import { CHANNELS } from "./channels";
import { daySchedule, daysInRange, localDayKey } from "./epg";
import { GENRES, genreName } from "./genres";
import { hashString } from "./random";
import type {
  Channel,
  ContentProvider,
  Genre,
  Page,
  Program,
  Rail,
  Season,
  TimeRange,
  Title,
  TitleQuery,
  TitleSummary,
} from "../types";
import { toSummary } from "../types";

export interface MockProviderOptions {
  /** Prefijo de las rutas de imágenes (basePath del sitio). */
  assetBase?: string;
  /** Reloj inyectable: decide qué programa está "en vivo" y el destacado del día. */
  now?: () => Date;
}

const DEFAULT_PAGE_SIZE = 24;

/** Minúsculas y sin acentos, para buscar "accion" y encontrar "Acción". */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Catálogo local, sin red ni base de datos: el proveedor por defecto. */
export class MockContentProvider implements ContentProvider {
  readonly id = "mock" as const;
  readonly attribution = null;
  private readonly assetBase: string;
  private readonly now: () => Date;

  constructor(options: MockProviderOptions = {}) {
    this.assetBase = options.assetBase ?? "";
    this.now = options.now ?? (() => new Date());
  }

  private asset(path: string): string {
    return `${this.assetBase}${path}`;
  }

  private withAssets(title: Title): Title {
    return {
      ...title,
      images: {
        poster: this.asset(title.images.poster),
        backdrop: this.asset(title.images.backdrop),
        logo: title.images.logo && this.asset(title.images.logo),
        depthMap: title.images.depthMap && this.asset(title.images.depthMap),
      },
    };
  }

  private titles(): Title[] {
    return catalog().map((entry) => this.withAssets(entry.title));
  }

  private summaries(list: readonly Title[]): TitleSummary[] {
    return list.map(toSummary);
  }

  private playable(): Title[] {
    return this.titles().filter((title) => !title.comingSoon);
  }

  async getGenres(): Promise<Genre[]> {
    return GENRES.map((genre) => ({ ...genre }));
  }

  async getTitle(slug: string): Promise<Title | null> {
    return this.titles().find((title) => title.slug === slug) ?? null;
  }

  async getTitles(query: TitleQuery = {}): Promise<Page<TitleSummary>> {
    const {
      type,
      genre,
      kids,
      sort = "popularity",
      page = 1,
      pageSize = DEFAULT_PAGE_SIZE,
    } = query;
    const filtered = this.titles().filter(
      (title) =>
        (type === undefined || title.type === type) &&
        (genre === undefined || title.genres.includes(genre)) &&
        (kids === undefined || title.isKids === kids),
    );
    const sorted = [...filtered].sort((a, b) => {
      switch (sort) {
        case "newest":
          return b.releaseDate.localeCompare(a.releaseDate);
        case "score":
          return b.score - a.score;
        case "name":
          return a.name.localeCompare(b.name, "es");
        default:
          return b.popularity - a.popularity;
      }
    });
    const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
    const current = Math.min(Math.max(1, page), totalPages);
    return {
      items: this.summaries(sorted.slice((current - 1) * pageSize, current * pageSize)),
      page: current,
      totalPages,
      totalItems: sorted.length,
    };
  }

  async getSeasons(slug: string): Promise<Season[]> {
    return catalog().find((entry) => entry.title.slug === slug)?.seasons ?? [];
  }

  async getSimilar(slug: string, limit = 12): Promise<TitleSummary[]> {
    const base = await this.getTitle(slug);
    if (!base) return [];
    const genres = new Set(base.genres);
    const scored = this.playable()
      .filter((title) => title.slug !== slug)
      .map((title) => ({
        title,
        score:
          title.genres.filter((g) => genres.has(g)).length * 2 +
          (title.type === base.type ? 1 : 0) +
          (title.isKids === base.isKids ? 1 : 0),
      }))
      .filter(({ score }) => score > 1)
      .sort((a, b) => b.score - a.score || b.title.popularity - a.title.popularity);
    return this.summaries(scored.slice(0, limit).map(({ title }) => title));
  }

  /** Destacado del hero: rota cada día entre los estrenos más populares. */
  async getFeatured(): Promise<Title> {
    const candidates = this.playable()
      .filter((title) => title.isNew)
      .sort((a, b) => b.popularity - a.popularity)
      .slice(0, 5);
    const pool = candidates.length > 0 ? candidates : this.playable();
    const pick = pool[hashString(localDayKey(this.now())) % pool.length];
    if (!pick) throw new Error("El catálogo mock está vacío");
    return pick;
  }

  /** Billboard: los estrenos más populares (o los más populares, si no hay estrenos). */
  async getBillboard(limit = 5): Promise<Title[]> {
    const byPopularity = [...this.playable()].sort((a, b) => b.popularity - a.popularity);
    const fresh = byPopularity.filter((title) => title.isNew);
    const pool = fresh.length > 0 ? fresh : byPopularity;
    return pool.slice(0, Math.max(1, limit));
  }

  async getTop10(): Promise<TitleSummary[]> {
    return this.summaries(
      [...this.playable()].sort((a, b) => b.popularity - a.popularity).slice(0, 10),
    );
  }

  async getHomeRails(): Promise<Rail[]> {
    const playable = this.playable();
    const byPopularity = [...playable].sort((a, b) => b.popularity - a.popularity);
    const rail = (id: string, kind: Rail["kind"], title: string, list: readonly Title[]): Rail => ({
      id,
      kind,
      title,
      items: this.summaries(list.slice(0, 20)),
    });
    const genreRail = (genre: string, title: string) =>
      rail(
        `genre-${genre}`,
        "genre",
        title,
        byPopularity.filter((t) => t.genres.includes(genre)),
      );
    const rails = [
      rail("top10", "top10", "Top 10 en Argentina hoy", byPopularity.slice(0, 10)),
      rail(
        "new",
        "new",
        "Nuevos estrenos",
        byPopularity.filter((t) => t.isNew),
      ),
      rail("trending", "trending", "Tendencias", byPopularity.slice(10)),
      genreRail("ciencia-ficcion", `${genreName("ciencia-ficcion")} que brilla`),
      rail(
        "binge",
        "collection",
        "Series para maratonear",
        byPopularity.filter((t) => t.type === "series" && t.seasonCount >= 3),
      ),
      genreRail("comedia", "Para reírse un rato"),
      genreRail("thriller", "Suspenso de principio a fin"),
      rail(
        "kids",
        "kids",
        "Para toda la familia",
        byPopularity.filter((t) => t.isKids),
      ),
      genreRail("documental", "Historias reales"),
      rail(
        "short",
        "collection",
        "Películas de menos de 100 minutos",
        byPopularity.filter((t) => t.type === "movie" && (t.durationMinutes ?? 999) < 100),
      ),
      rail(
        "coming-soon",
        "coming-soon",
        "Próximamente",
        this.titles()
          .filter((t) => t.comingSoon)
          .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate)),
      ),
    ];
    return rails.filter((r) => r.items.length > 0);
  }

  async search(query: string, limit = 20): Promise<TitleSummary[]> {
    const needle = normalize(query);
    if (needle.length === 0) return [];
    const scored = this.titles()
      .map((title) => {
        const name = normalize(title.name);
        let score = 0;
        if (name.startsWith(needle)) score += 5;
        else if (name.split(/\s+/).some((word) => word.startsWith(needle))) score += 4;
        else if (name.includes(needle)) score += 3;
        if (title.genres.some((g) => normalize(genreName(g)).startsWith(needle))) score += 2;
        if (title.cast.some((person) => normalize(person.name).includes(needle))) score += 1;
        return { title, score };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score || b.title.popularity - a.title.popularity);
    return this.summaries(scored.slice(0, limit).map(({ title }) => title));
  }

  async getChannels(): Promise<Channel[]> {
    return CHANNELS.map(({ category, ...channel }) => ({
      ...channel,
      category,
      logo: this.asset(channel.logo),
    }));
  }

  async getSchedule(channelSlug: string, range: TimeRange): Promise<Program[]> {
    const channel = CHANNELS.find((c) => c.slug === channelSlug);
    if (!channel || range.to <= range.from) return [];
    const titles = catalog().map((entry) => entry.title);
    const now = this.now().getTime();
    const from = range.from.getTime();
    const to = range.to.getTime();
    return daysInRange(range.from, range.to)
      .flatMap((day) => daySchedule(channel, day, titles))
      .filter((program) => Date.parse(program.endsAt) > from && Date.parse(program.startsAt) < to)
      .map((program) => ({
        ...program,
        isLive: Date.parse(program.startsAt) <= now && now < Date.parse(program.endsAt),
      }));
  }
}
