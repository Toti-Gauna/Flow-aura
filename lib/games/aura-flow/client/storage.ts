/** Almacenamiento clave-valor mínimo: `localStorage` en el navegador, memoria en tests. */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export const storageKeys = {
  /** Sala y token de la pantalla anfitriona de este dispositivo. */
  board: "aura-flow:board",
  /** Token de reconexión del jugador en una sala. */
  player: (code: string) => `aura-flow:player:${code}`,
  /** Último nombre y color usados en este dispositivo. */
  profile: "aura-flow:profile",
} as const;

export function createMemoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = new Map(Object.entries(initial));
  return {
    get: (key) => data.get(key) ?? null,
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
}

/**
 * `localStorage` (o `sessionStorage`, uno por pestaña) tolerante a fallos (modo privado,
 * cuota llena, cookies bloqueadas): si no se puede usar, el juego sigue funcionando, solo que
 * sin reanudar tras recargar.
 */
export function createBrowserStore(kind: "local" | "session" = "local"): KeyValueStore {
  const fallback = createMemoryStore();
  const storage = (() => {
    try {
      const area = kind === "local" ? window.localStorage : window.sessionStorage;
      const probe = "aura-flow:probe";
      area.setItem(probe, probe);
      area.removeItem(probe);
      return area;
    } catch {
      return null;
    }
  })();
  if (!storage) return fallback;
  return {
    get: (key) => {
      try {
        return storage.getItem(key);
      } catch {
        return fallback.get(key);
      }
    },
    set: (key, value) => {
      try {
        storage.setItem(key, value);
      } catch {
        fallback.set(key, value);
      }
    },
    remove: (key) => {
      try {
        storage.removeItem(key);
      } catch {
        fallback.remove(key);
      }
    },
  };
}
