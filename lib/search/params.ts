import type { TitleType } from "@/lib/content/types";

import type { SearchFilters } from "./types";

const TITLE_TYPES: readonly TitleType[] = ["movie", "series", "special"];

/** Filtros a partir de la URL (`?genre=drama&type=movie&decade=2010&audio=en`). */
export function filtersFromParams(params: Pick<URLSearchParams, "get">): SearchFilters {
  const type = params.get("type");
  const decade = Number(params.get("decade"));
  return {
    genre: params.get("genre") ?? undefined,
    type: TITLE_TYPES.find((value) => value === type),
    decade: Number.isInteger(decade) && decade > 0 ? decade : undefined,
    audio: params.get("audio") ?? undefined,
  };
}

/** URL de la búsqueda (solo los parámetros con valor); sin ninguno, la ruta sola. */
export function searchParamsFor(
  query: string,
  filters: SearchFilters,
  pathname = window.location.pathname,
): string {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (filters.genre) params.set("genre", filters.genre);
  if (filters.type) params.set("type", filters.type);
  if (filters.decade) params.set("decade", String(filters.decade));
  if (filters.audio) params.set("audio", filters.audio);
  const search = params.toString();
  return search ? `?${search}` : pathname;
}
