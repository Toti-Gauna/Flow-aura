import { useSyncExternalStore } from "react";

import { THRESHOLD_LIMITS } from "./calibration";
import type { SwipeThresholds } from "./tracker";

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

/** Umbrales calibrados por la persona (en este dispositivo). */
export const CALIBRATION_KEY = "flow-aura:gestures:calibration";

export function loadCalibration(): SwipeThresholds | null {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(CALIBRATION_KEY) ?? "null");
    if (!parsed || typeof parsed !== "object") return null;
    const { swipeX, swipeY } = parsed as Partial<SwipeThresholds>;
    if (typeof swipeX !== "number" || typeof swipeY !== "number") return null;
    const fit = (value: number, [min, max]: readonly [number, number]) =>
      Math.min(max, Math.max(min, value));
    return {
      swipeX: fit(swipeX, THRESHOLD_LIMITS.swipeX),
      swipeY: fit(swipeY, THRESHOLD_LIMITS.swipeY),
    };
  } catch {
    return null;
  }
}

export function saveCalibration(thresholds: SwipeThresholds): void {
  try {
    window.localStorage.setItem(CALIBRATION_KEY, JSON.stringify(thresholds));
  } catch {
    // Sin almacenamiento: la calibración dura hasta recargar.
  }
}
