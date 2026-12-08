import { useCallback, useSyncExternalStore } from "react";

/**
 * Listas del perfil guardadas en el dispositivo (localStorage) hasta que existan cuentas
 * (fase 9): "Mi Lista" y los recordatorios de "Próximamente". Se sincronizan entre pestañas.
 */
export const LIBRARY_KEYS = {
  myList: "flow-aura:my-list",
  reminders: "flow-aura:reminders",
} as const;

export type LibraryList = keyof typeof LIBRARY_KEYS;

const EMPTY: readonly string[] = Object.freeze([]);
const listeners = new Set<() => void>();
const cache = new Map<LibraryList, readonly string[]>();

function read(list: LibraryList): readonly string[] {
  const cached = cache.get(list);
  if (cached) return cached;
  let value: readonly string[] = EMPTY;
  try {
    const raw = window.localStorage.getItem(LIBRARY_KEYS[list]);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) value = parsed.filter((item) => typeof item === "string");
  } catch {
    value = EMPTY;
  }
  cache.set(list, value);
  return value;
}

function write(list: LibraryList, value: readonly string[]): void {
  cache.set(list, value);
  try {
    window.localStorage.setItem(LIBRARY_KEYS[list], JSON.stringify(value));
  } catch {
    // Sin almacenamiento (modo privado estricto): la lista vive solo en esta pestaña.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    const list = (Object.keys(LIBRARY_KEYS) as LibraryList[]).find(
      (key) => LIBRARY_KEYS[key] === event.key,
    );
    if (!list) return;
    cache.delete(list);
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Agrega (al principio) o quita un título. Devuelve si quedó en la lista. */
export function toggleInLibrary(list: LibraryList, slug: string): boolean {
  const current = read(list);
  const present = current.includes(slug);
  write(list, present ? current.filter((item) => item !== slug) : [slug, ...current]);
  return !present;
}

export function libraryItems(list: LibraryList): readonly string[] {
  return read(list);
}

/** Solo tests: olvida lo leído para volver a leer localStorage. */
export function resetLibraryCache(): void {
  cache.clear();
}

/** `[está, alternar]` para un título en una lista. En el servidor, no está. */
export function useLibraryItem(list: LibraryList, slug: string): [boolean, () => boolean] {
  const present = useSyncExternalStore(
    subscribe,
    () => read(list).includes(slug),
    () => false,
  );
  const toggle = useCallback(() => toggleInLibrary(list, slug), [list, slug]);
  return [present, toggle];
}
