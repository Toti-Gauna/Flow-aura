"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Avisa que cambió algo guardado (después de escribir un récord). */
export function notifyStored(): void {
  for (const listener of listeners) listener();
}

/** `localStorage` del navegador, o `undefined` si no se puede usar (modo privado, servidor). */
export function browserStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * El texto guardado bajo `key` (récords de los juegos). En el servidor y en el primer render
 * es `null`, así que el HTML coincide; se actualiza al escribir (con `notifyStored`) o si
 * cambia en otra pestaña.
 */
export function useStoredString(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return browserStorage()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    () => null,
  );
}
