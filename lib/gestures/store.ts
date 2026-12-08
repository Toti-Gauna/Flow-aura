import { useSyncExternalStore } from "react";

/**
 * Modo gestos (cámara + manos) encendido o apagado. Se publica también como
 * `data-gestures="on"` en <html>: el CSS dibuja el foco de los gestos con eso.
 */
let active = false;
const listeners = new Set<() => void>();

export function isGestureMode(): boolean {
  return active;
}

export function setGestureMode(on: boolean): void {
  if (on === active) return;
  active = on;
  if (typeof document !== "undefined") {
    if (on) document.documentElement.dataset.gestures = "on";
    else delete document.documentElement.dataset.gestures;
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useGestureMode(): boolean {
  return useSyncExternalStore(subscribe, isGestureMode, () => false);
}
