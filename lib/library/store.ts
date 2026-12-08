import { useCallback, useSyncExternalStore } from "react";

import type { TitleSummary } from "@/lib/content/types";

/**
 * Listas del perfil guardadas en el dispositivo (localStorage) hasta que existan cuentas
 * (fase 9): "Mi Lista", los recordatorios de "Próximamente" y las búsquedas recientes. Se
 * sincronizan entre pestañas.
 */
export const LIBRARY_KEYS = {
  myList: "flow-aura:my-list",
  reminders: "flow-aura:reminders",
  recentSearches: "flow-aura:recent-searches",
} as const;

/** Tarjeta de cada título guardado, para mostrarlo aunque no esté en el índice local. */
export const TITLES_KEY = "flow-aura:titles";

export type LibraryList = keyof typeof LIBRARY_KEYS;

/** Cuántas búsquedas recientes se recuerdan. */
export const RECENT_SEARCHES_MAX = 8;

const EMPTY: readonly string[] = Object.freeze([]);
const listeners = new Set<() => void>();
const cache = new Map<LibraryList, readonly string[]>();
let titlesCache: Readonly<Record<string, TitleSummary>> | null = null;

function parse(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function read(list: LibraryList): readonly string[] {
  const cached = cache.get(list);
  if (cached) return cached;
  const parsed = parse(storage()?.getItem(LIBRARY_KEYS[list]) ?? null);
  const value = Array.isArray(parsed)
    ? parsed.filter((item): item is string => typeof item === "string")
    : EMPTY;
  cache.set(list, value);
  return value;
}

function persist(key: string, value: unknown): void {
  try {
    storage()?.setItem(key, JSON.stringify(value));
  } catch {
    // Sin espacio o sin almacenamiento (modo privado estricto): vive solo en esta pestaña.
  }
}

function notify(): void {
  listeners.forEach((listener) => listener());
}

function write(list: LibraryList, value: readonly string[]): void {
  cache.set(list, value);
  persist(LIBRARY_KEYS[list], value);
  notify();
}

function readTitles(): Readonly<Record<string, TitleSummary>> {
  if (titlesCache) return titlesCache;
  const parsed = parse(storage()?.getItem(TITLES_KEY) ?? null);
  titlesCache =
    parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, TitleSummary>)
      : {};
  return titlesCache;
}

function writeTitles(value: Record<string, TitleSummary>): void {
  titlesCache = value;
  persist(TITLES_KEY, value);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === TITLES_KEY) titlesCache = null;
    const list = (Object.keys(LIBRARY_KEYS) as LibraryList[]).find(
      (key) => LIBRARY_KEYS[key] === event.key,
    );
    if (list) cache.delete(list);
    if (list || event.key === TITLES_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Agrega (al principio) o quita un título. Devuelve si quedó en la lista. Con `title`, guarda
 * también su tarjeta.
 */
export function toggleInLibrary(list: LibraryList, slug: string, title?: TitleSummary): boolean {
  const current = read(list);
  const present = current.includes(slug);
  if (!present && title) writeTitles({ ...readTitles(), [slug]: title });
  write(list, present ? current.filter((item) => item !== slug) : [slug, ...current]);
  return !present;
}

/** Reemplaza el orden de una lista (solo con los elementos que ya tenía). */
export function reorderLibrary(list: LibraryList, order: readonly string[]): void {
  const current = read(list);
  const known = new Set(current);
  const next = order.filter((item) => known.has(item));
  const missing = current.filter((item) => !next.includes(item));
  write(list, [...next, ...missing]);
}

/**
 * Aplica un nuevo orden de un subconjunto (la lista filtrada) a la lista completa: los
 * elementos del subconjunto ocupan sus mismos lugares, en el orden nuevo.
 */
export function mergeOrder(full: readonly string[], subset: readonly string[]): string[] {
  const members = new Set(subset);
  const queue = subset.filter((item) => full.includes(item));
  return full.map((item) => (members.has(item) ? (queue.shift() ?? item) : item));
}

/** Mueve un elemento `offset` posiciones (−1 antes, +1 después), sin salirse de la lista. */
export function moveInLibrary(list: LibraryList, item: string, offset: number): void {
  const current = [...read(list)];
  const from = current.indexOf(item);
  if (from < 0) return;
  const to = Math.min(current.length - 1, Math.max(0, from + offset));
  if (to === from) return;
  current.splice(from, 1);
  current.splice(to, 0, item);
  write(list, current);
}

/** Recuerda una búsqueda al principio de las recientes, sin repetir. */
export function rememberSearch(query: string): void {
  const value = query.trim();
  if (!value) return;
  const lower = value.toLowerCase();
  const rest = read("recentSearches").filter((item) => item.toLowerCase() !== lower);
  write("recentSearches", [value, ...rest].slice(0, RECENT_SEARCHES_MAX));
}

export function clearLibrary(list: LibraryList): void {
  write(list, EMPTY);
}

export function libraryItems(list: LibraryList): readonly string[] {
  return read(list);
}

/** Tarjeta guardada de un título, si se agregó desde esta app. */
export function rememberedTitle(slug: string): TitleSummary | null {
  return readTitles()[slug] ?? null;
}

/** Solo tests: olvida lo leído para volver a leer localStorage. */
export function resetLibraryCache(): void {
  cache.clear();
  titlesCache = null;
}

/** Los elementos de una lista, reactivos. En el servidor, vacía. */
export function useLibraryList(list: LibraryList): readonly string[] {
  return useSyncExternalStore(
    subscribe,
    () => read(list),
    () => EMPTY,
  );
}

/** `[está, alternar]` para un título en una lista. En el servidor, no está. */
export function useLibraryItem(
  list: LibraryList,
  slug: string,
  title?: TitleSummary,
): [boolean, () => boolean] {
  const present = useSyncExternalStore(
    subscribe,
    () => read(list).includes(slug),
    () => false,
  );
  const toggle = useCallback(() => toggleInLibrary(list, slug, title), [list, slug, title]);
  return [present, toggle];
}
