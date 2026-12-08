import { pickSummary } from "./summary";
import type {
  Attribution,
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
} from "./types";

export interface ClosedCatalogOptions {
  /** Páginas de cada lista (películas, series) que entran al catálogo. Por defecto 5. */
  pages?: number;
}

/**
 * Catálogo cerrado para el sitio estático. Con un origen enorme como TMDB, el build no puede
 * generar una ficha por cada título que aparezca en "similares" o en una búsqueda: este
 * proveedor fija un conjunto (Home, destacados, Top 10 y las primeras páginas de películas,
 * series y kids) y filtra todo lo demás a ese conjunto, así ningún link queda roto.
 */
export class ClosedCatalogProvider implements ContentProvider {
  readonly id: ContentProvider["id"];
  readonly attribution: Attribution | null;
  private readonly pages: number;
  private known: Promise<Map<string, TitleSummary>> | undefined;

  constructor(
    private readonly inner: ContentProvider,
    options: ClosedCatalogOptions = {},
  ) {
    this.id = inner.id;
    this.attribution = inner.attribution;
    this.pages = options.pages ?? 5;
  }

  /** Títulos del catálogo, en orden de llegada (Home primero, después por popularidad). */
  catalog(): Promise<Map<string, TitleSummary>> {
    this.known ??= this.collect();
    return this.known;
  }

  private async collect(): Promise<Map<string, TitleSummary>> {
    const inner = this.inner;
    const pages = Array.from({ length: this.pages }, (_, i) => i + 1);
    const [rails, billboard, top10, ...lists] = await Promise.all([
      inner.getHomeRails(),
      inner.getBillboard(),
      inner.getTop10(),
      ...pages.map((page) => inner.getTitles({ type: "movie", page })),
      ...pages.map((page) => inner.getTitles({ type: "series", page })),
      ...pages.slice(0, 2).map((page) => inner.getTitles({ kids: true, page })),
    ]);
    const known = new Map<string, TitleSummary>();
    const add = (items: readonly TitleSummary[]) => {
      for (const item of items) if (!known.has(item.slug)) known.set(item.slug, pickSummary(item));
    };
    add(billboard);
    rails.forEach((rail) => add(rail.items));
    add(top10);
    lists.forEach((page) => add(page.items));
    return known;
  }

  private async only(items: readonly TitleSummary[], limit?: number): Promise<TitleSummary[]> {
    const known = await this.catalog();
    return items.filter((item) => known.has(item.slug)).slice(0, limit);
  }

  getGenres(): Promise<Genre[]> {
    return this.inner.getGenres();
  }

  async getTitle(slug: string): Promise<Title | null> {
    return (await this.catalog()).has(slug) ? this.inner.getTitle(slug) : null;
  }

  async getTitles(query: TitleQuery = {}): Promise<Page<TitleSummary>> {
    const { type, genre, kids, sort = "popularity", page = 1, pageSize = 20 } = query;
    const items = [...(await this.catalog()).values()].filter(
      (item) =>
        (!type || item.type === type) &&
        (!genre || item.genres.includes(genre)) &&
        (kids === undefined || item.isKids === kids),
    );
    if (sort === "name") items.sort((a, b) => a.name.localeCompare(b.name, "es"));
    if (sort === "score") items.sort((a, b) => b.score - a.score);
    if (sort === "newest") items.sort((a, b) => b.year - a.year);
    const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
    return {
      items: items.slice((page - 1) * pageSize, page * pageSize),
      page,
      totalPages,
      totalItems: items.length,
    };
  }

  getSeasons(slug: string): Promise<Season[]> {
    return this.inner.getSeasons(slug);
  }

  async getSimilar(slug: string, limit = 12): Promise<TitleSummary[]> {
    return this.only(await this.inner.getSimilar(slug, limit * 2), limit);
  }

  getFeatured(): Promise<Title> {
    return this.inner.getFeatured();
  }

  getBillboard(limit?: number): Promise<Title[]> {
    return this.inner.getBillboard(limit);
  }

  getTop10(): Promise<TitleSummary[]> {
    return this.inner.getTop10();
  }

  getHomeRails(): Promise<Rail[]> {
    return this.inner.getHomeRails();
  }

  async search(query: string, limit = 20): Promise<TitleSummary[]> {
    return this.only(await this.inner.search(query, limit * 2), limit);
  }

  getChannels(): Promise<Channel[]> {
    return this.inner.getChannels();
  }

  getSchedule(channelSlug: string, range: TimeRange): Promise<Program[]> {
    return this.inner.getSchedule(channelSlug, range);
  }
}
