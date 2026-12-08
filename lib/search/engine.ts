import { editDistance, normalize, typoBudget, words } from "./normalize";
import type { SearchDoc, SearchFilters, SearchHit, Suggestion } from "./types";

/** Qué tan bien una palabra buscada calza con una palabra del texto (0 = nada). */
function tokenScore(token: string, word: string): number {
  if (word === token) return 1;
  if (word.startsWith(token)) return 0.85;
  const budget = typoBudget(token);
  if (budget === 0) return 0;
  // Prefijo con errores ("codgo au" → "codigo aurora") o la palabra entera con errores.
  const prefix = word.slice(0, token.length);
  const distance = Math.min(editDistance(token, word, budget), editDistance(token, prefix, budget));
  return distance <= budget ? 0.6 - distance * 0.15 : 0;
}

/** Cada palabra buscada tiene que aparecer en el texto; devuelve el promedio o 0. */
function fieldScore(tokens: readonly string[], text: readonly string[]): number {
  let total = 0;
  for (const token of tokens) {
    let best = 0;
    for (const word of text) best = Math.max(best, tokenScore(token, word));
    if (best === 0) return 0;
    total += best;
  }
  return total / tokens.length;
}

interface Prepared {
  doc: SearchDoc;
  name: string[];
  nameText: string;
  people: string[][];
  genres: string[];
}

/**
 * Índice listo para buscar: normaliza una sola vez el nombre, el elenco y los géneros de cada
 * título. `genreNames` traduce ids de género a su nombre visible.
 */
export function createSearchEngine(
  docs: readonly SearchDoc[],
  genreNames: Readonly<Record<string, string>> = {},
) {
  const prepared: Prepared[] = docs.map((doc) => ({
    doc,
    name: words(doc.name),
    nameText: normalize(doc.name),
    people: doc.people.map(words),
    genres: doc.genres.flatMap((id) => words(genreNames[id] ?? id)),
  }));

  function matchesFilters(doc: SearchDoc, filters: SearchFilters): boolean {
    if (filters.genre && !doc.genres.includes(filters.genre)) return false;
    if (filters.type && doc.type !== filters.type) return false;
    if (filters.decade !== undefined && Math.floor(doc.year / 10) * 10 !== filters.decade) {
      return false;
    }
    if (filters.audio && !doc.audio.includes(filters.audio)) return false;
    if (filters.kids && !doc.isKids) return false;
    return true;
  }

  /** Resultados ordenados por relevancia; sin texto, lo más popular que cumpla los filtros. */
  function search(query: string, filters: SearchFilters = {}, limit = 60): SearchHit[] {
    const tokens = words(query);
    const candidates = prepared.filter((item) => matchesFilters(item.doc, filters));
    if (tokens.length === 0) {
      return candidates
        .map((item) => ({ doc: item.doc, score: item.doc.popularity, matched: "name" as const }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    }
    const phrase = tokens.join(" ");
    const hits: SearchHit[] = [];
    for (const item of candidates) {
      let name = fieldScore(tokens, item.name);
      if (name > 0 && item.nameText.startsWith(phrase)) name += 0.5;
      const person = Math.max(0, ...item.people.map((p) => fieldScore(tokens, p))) * 0.7;
      const genre = fieldScore(tokens, item.genres) * 0.5;
      const best = Math.max(name, person, genre);
      if (best === 0) continue;
      const matched = best === name ? "name" : best === person ? "person" : "genre";
      // La popularidad desempata sin pisar la relevancia.
      hits.push({ doc: item.doc, score: best + item.doc.popularity / 1000, matched });
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  /** Autocompletado: títulos, personas y géneros que empiezan como lo escrito. */
  function suggest(query: string, limit = 6): Suggestion[] {
    const tokens = words(query);
    if (tokens.length === 0) return [];
    const out: Suggestion[] = [];
    const seen = new Set<string>();
    const add = (suggestion: Suggestion) => {
      const key = `${suggestion.kind}:${normalize(suggestion.label)}`;
      if (seen.has(key) || out.length >= limit) return;
      seen.add(key);
      out.push(suggestion);
    };
    for (const hit of search(query, {}, limit)) {
      if (hit.matched === "name") add({ kind: "title", label: hit.doc.name, slug: hit.doc.slug });
    }
    for (const item of prepared) {
      item.doc.people.forEach((person, index) => {
        if (fieldScore(tokens, item.people[index]!) >= 0.85) {
          add({ kind: "person", label: person, slug: null });
        }
      });
    }
    for (const [id, name] of Object.entries(genreNames)) {
      if (fieldScore(tokens, words(name)) >= 0.85) add({ kind: "genre", label: name, slug: id });
    }
    return out;
  }

  return { search, suggest };
}

export type SearchEngine = ReturnType<typeof createSearchEngine>;
