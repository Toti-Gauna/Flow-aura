import type { GenreId } from "../mock/genres";

/** Géneros de TMDB (película y TV) → taxonomía propia de Flow Aura. */
const FROM_TMDB: Record<number, readonly GenreId[]> = {
  28: ["accion"],
  12: ["aventura"],
  16: ["animacion"],
  35: ["comedia"],
  80: ["crimen"],
  99: ["documental"],
  18: ["drama"],
  10751: ["familia"],
  14: ["fantasia"],
  27: ["terror"],
  10402: ["musica"],
  9648: ["misterio"],
  10749: ["romance"],
  878: ["ciencia-ficcion"],
  53: ["thriller"],
  // Solo TV:
  10759: ["accion", "aventura"],
  10762: ["familia"],
  10765: ["ciencia-ficcion", "fantasia"],
};

/** Géneros infantiles de TMDB (Familia y Kids). */
export const TMDB_KIDS_GENRES = new Set([10751, 10762]);

/** Ids de TMDB → ids propios, sin repetidos y en orden. */
export function mapTmdbGenres(ids: readonly number[]): GenreId[] {
  return [...new Set(ids.flatMap((id) => FROM_TMDB[id] ?? []))];
}

const MOVIE: Record<GenreId, number> = {
  accion: 28,
  aventura: 12,
  animacion: 16,
  "ciencia-ficcion": 878,
  comedia: 35,
  crimen: 80,
  documental: 99,
  drama: 18,
  familia: 10751,
  fantasia: 14,
  misterio: 9648,
  musica: 10402,
  romance: 10749,
  terror: 27,
  thriller: 53,
};

/** TMDB no tiene en TV música, romance, terror ni thriller como géneros propios. */
const TV: Partial<Record<GenreId, number>> = {
  accion: 10759,
  aventura: 10759,
  animacion: 16,
  "ciencia-ficcion": 10765,
  comedia: 35,
  crimen: 80,
  documental: 99,
  drama: 18,
  familia: 10751,
  fantasia: 10765,
  misterio: 9648,
};

/** Id propio → id de TMDB para `discover`; `undefined` si ese medio no lo tiene. */
export function toTmdbGenre(genre: string, media: "movie" | "tv"): number | undefined {
  return media === "movie" ? MOVIE[genre as GenreId] : TV[genre as GenreId];
}
