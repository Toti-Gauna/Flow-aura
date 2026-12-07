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

export function genreName(id: string): string {
  return GENRES.find((genre) => genre.id === id)?.name ?? id;
}
