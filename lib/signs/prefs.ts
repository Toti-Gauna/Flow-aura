/**
 * Preferencias del intérprete de señas, guardadas en el dispositivo (`flow-aura:signs`):
 * si está prendido en el player, qué personaje, y el tamaño y el lado del recuadro. Nunca
 * se prende solo, y la fuente de audio (micrófono o modelo) se elige cada vez: no se guarda.
 */
import { useSyncExternalStore } from "react";

import { CHARACTERS, DEFAULT_CHARACTER, type CharacterId } from "./characters";

export const SIGNS_STORAGE_KEY = "flow-aura:signs";

export type SignSize = "s" | "m" | "l";
export type SignSide = "left" | "right";

export interface SignPrefs {
  readonly enabled: boolean;
  readonly character: CharacterId;
  readonly size: SignSize;
  readonly side: SignSide;
}

export const SIGN_SIZES: readonly SignSize[] = ["s", "m", "l"];
export const SIGN_SIDES: readonly SignSide[] = ["left", "right"];

export const DEFAULT_SIGN_PREFS: SignPrefs = {
  enabled: false,
  character: DEFAULT_CHARACTER,
  size: "m",
  side: "right",
};

/** Lee lo guardado; cualquier valor desconocido vuelve al valor por defecto. */
export function parseSignPrefs(raw: string | null): SignPrefs {
  if (!raw) return DEFAULT_SIGN_PREFS;
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof SignPrefs, unknown>> | null;
    if (!data || typeof data !== "object") return DEFAULT_SIGN_PREFS;
    return {
      enabled: data.enabled === true,
      character:
        CHARACTERS.find((character) => character.id === data.character)?.id ?? DEFAULT_CHARACTER,
      size: SIGN_SIZES.find((size) => size === data.size) ?? DEFAULT_SIGN_PREFS.size,
      side: SIGN_SIDES.find((side) => side === data.side) ?? DEFAULT_SIGN_PREFS.side,
    };
  } catch {
    return DEFAULT_SIGN_PREFS;
  }
}

const listeners = new Set<() => void>();
let cached: { raw: string | null; value: SignPrefs } | null = null;
/** Respaldo en memoria cuando el navegador no deja usar `localStorage`. */
let memory: string | null = null;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(SIGNS_STORAGE_KEY);
  } catch {
    return memory;
  }
}

export function getSignPrefs(): SignPrefs {
  const raw = readRaw();
  if (!cached || cached.raw !== raw) cached = { raw, value: parseSignPrefs(raw) };
  return cached.value;
}

export function setSignPrefs(patch: Partial<SignPrefs>): void {
  const raw = JSON.stringify({ ...getSignPrefs(), ...patch });
  memory = raw;
  try {
    window.localStorage.setItem(SIGNS_STORAGE_KEY, raw);
  } catch {
    // Sin almacenamiento (modo privado): la preferencia vale hasta recargar.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === SIGNS_STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Preferencias del intérprete (en el servidor y al hidratar, las de por defecto). */
export function useSignPrefs(): SignPrefs {
  return useSyncExternalStore(subscribe, getSignPrefs, () => DEFAULT_SIGN_PREFS);
}
