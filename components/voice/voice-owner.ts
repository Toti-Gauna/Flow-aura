import { useEffect, useId, useSyncExternalStore } from "react";

/**
 * Un solo micrófono para toda la app. Puede haber más de un control de voz montado a la vez
 * (el del shell queda vivo, oculto, mientras se ve el player, que tiene el suyo): escucha y
 * muestra el HUD solo el último que apareció. Al irse, le devuelve el turno al anterior.
 */
let owners: string[] = [];
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function claim(id: string): () => void {
  owners = [...owners.filter((other) => other !== id), id];
  listeners.forEach((listener) => listener());
  return () => {
    owners = owners.filter((other) => other !== id);
    listeners.forEach((listener) => listener());
  };
}

/** `true` en el control de voz que tiene el micrófono (el último montado y visible). */
export function useVoiceOwner(): boolean {
  const id = useId();
  useEffect(() => claim(id), [id]);
  return useSyncExternalStore(
    subscribe,
    () => owners[owners.length - 1] === id,
    () => false,
  );
}
