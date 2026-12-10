import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

import type { Genre } from "../types";

export const GENRES = [
  { id: "accion", name: "Acción" },
  { id: "aventura", name: "Aventura" },
  { id: "animacion", name: "Animación" },
  { id: "ciencia-ficcion", name: "Ciencia ficción" },
  { id: "comedia", name: "Comedia" },
  { id: "crimen", name: "Crimen" },
  { id: "documental", name: "Documental" },
  { id: "drama", name: "Drama" },
  { id: "familia", name: "Familia" },
  { id: "fantasia", name: "Fantasía" },
  { id: "misterio", name: "Misterio" },
  { id: "musica", name: "Música" },
  { id: "romance", name: "Romance" },
  { id: "terror", name: "Terror" },
  { id: "thriller", name: "Thriller" },
] as const satisfies readonly Genre[];

export type GenreId = (typeof GENRES)[number]["id"];

export const GENRE_IDS = GENRES.map((genre) => genre.id) as readonly GenreId[];

/** Nombres en inglés de la taxonomía propia (los ids no cambian con el idioma). */
const ENGLISH: Readonly<Record<GenreId, string>> = {
  accion: "Action",
  aventura: "Adventure",
  animacion: "Animation",
  "ciencia-ficcion": "Science fiction",
  comedia: "Comedy",
  crimen: "Crime",
  documental: "Documentary",
  drama: "Drama",
  familia: "Family",
  fantasia: "Fantasy",
  misterio: "Mystery",
  musica: "Music",
  romance: "Romance",
  terror: "Horror",
  thriller: "Thriller",
};

export function genreName(id: string, locale: Locale = DEFAULT_LOCALE): string {
  const genre = GENRES.find((item) => item.id === id);
  if (!genre) return id;
  return locale === "en" ? ENGLISH[genre.id] : genre.name;
}

/** La taxonomía con los nombres en un idioma. */
export function localizedGenres(locale: Locale): Genre[] {
  return GENRES.map((genre) => ({ id: genre.id, name: genreName(genre.id, locale) }));
}
