/**
 * Pistas de navegación para las misiones que dependen de cómo se llegó a un título ("Encontrá
 * un título con la búsqueda y empezalo"). Viven en `sessionStorage`: no salen de la pestaña.
 */
const SEARCH_KEY = "flow-aura:search-results";
/** Lo buscado vale durante dos horas. */
const SEARCH_TTL_MS = 2 * 60 * 60_000;
const SEARCH_MAX = 40;

interface SearchMemory {
  at: number;
  slugs: string[];
}

function session(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Guarda los títulos que mostró la búsqueda (los primeros 40). */
export function noteSearchResults(slugs: readonly string[], now = Date.now()): void {
  if (slugs.length === 0) return;
  const previous = readSearch(now)?.slugs ?? [];
  const merged = [...new Set([...slugs, ...previous])].slice(0, SEARCH_MAX);
  try {
    session()?.setItem(SEARCH_KEY, JSON.stringify({ at: now, slugs: merged }));
  } catch {
    // Sin almacenamiento: la misión no se cumple por este camino.
  }
}

function readSearch(now: number): SearchMemory | null {
  try {
    const value = JSON.parse(session()?.getItem(SEARCH_KEY) ?? "null") as SearchMemory | null;
    if (!value || !Array.isArray(value.slugs) || typeof value.at !== "number") return null;
    return now - value.at > SEARCH_TTL_MS ? null : value;
  } catch {
    return null;
  }
}

/** ¿El título salió en una búsqueda reciente? */
export function cameFromSearch(slug: string, now = Date.now()): boolean {
  return readSearch(now)?.slugs.includes(slug) ?? false;
}
