import type { AuraPalette } from "@/lib/aura";
import type { ContentProvider, TitleType } from "@/lib/content/types";

/**
 * Lo que los juegos necesitan de un título del catálogo. La página (servidor) arma una lista
 * acotada con estos campos y se la pasa a la pantalla del juego: el catálogo completo no viaja.
 */
export interface GameTitle {
  slug: string;
  name: string;
  year: number;
  type: TitleType;
  /** Ids de género. */
  genres: readonly string[];
  poster: string;
  palette: AuraPalette;
}

/** Título con sinopsis (Trivia). */
export interface TriviaTitle extends GameTitle {
  synopsis: string;
}

export interface GenreNames {
  readonly [id: string]: string;
}

/** Títulos que viajan a Memoria (el tablero más grande usa 12). */
export const MEMORIA_POOL = 30;
/** Títulos que viajan a Trivia. */
export const TRIVIA_POOL = 40;

/**
 * Los títulos más populares del catálogo (sin nombres repetidos), con lo mínimo para
 * jugar. Corre en el servidor.
 */
export async function loadGameTitles(
  content: ContentProvider,
  limit: number,
): Promise<GameTitle[]> {
  const { items } = await content.getTitles({ sort: "popularity", pageSize: limit * 2 });
  const seen = new Set<string>();
  const titles: GameTitle[] = [];
  for (const item of items) {
    const key = item.name.trim().toLocaleLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    titles.push({
      slug: item.slug,
      name: item.name,
      year: item.year,
      type: item.type,
      genres: item.genres,
      poster: item.images.poster,
      palette: item.palette,
    });
    if (titles.length === limit) break;
  }
  return titles;
}

/** Igual que `loadGameTitles`, con la sinopsis de cada título (una consulta por título). */
export async function loadTriviaTitles(
  content: ContentProvider,
  limit: number,
): Promise<TriviaTitle[]> {
  const titles = await loadGameTitles(content, limit);
  const details = await Promise.all(
    titles.map((title) => content.getTitle(title.slug).catch(() => null)),
  );
  return titles.map((title, index) => ({ ...title, synopsis: details[index]?.synopsis ?? "" }));
}

/** id → nombre de los géneros, en el idioma del proveedor. */
export async function loadGenreNames(content: ContentProvider): Promise<GenreNames> {
  const genres = await content.getGenres();
  return Object.fromEntries(genres.map((genre) => [genre.id, genre.name]));
}
