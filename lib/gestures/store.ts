import { useSyncExternalStore } from "react";

import { THRESHOLD_LIMITS } from "./calibration";
import { DEFAULT_TILT } from "./tilt";
import type { GestureMode, SwipeThresholds } from "./tracker";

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
    const { swipeX, swipeY, tilt } = parsed as Partial<SwipeThresholds>;
    if (typeof swipeX !== "number" || typeof swipeY !== "number") return null;
    const fit = (value: number, [min, max]: readonly [number, number]) =>
      Math.min(max, Math.max(min, value));
    return {
      swipeX: fit(swipeX, THRESHOLD_LIMITS.swipeX),
      swipeY: fit(swipeY, THRESHOLD_LIMITS.swipeY),
      // Las calibraciones de antes de inclinar la mano no la tienen: queda la de fábrica.
      tilt: typeof tilt === "number" ? fit(tilt, THRESHOLD_LIMITS.tilt) : DEFAULT_TILT,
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

/** Qué se ve en el panel: solo el dibujo de las manos o la imagen de la cámara con las manos encima. */
export type GestureView = "hand" | "camera";

export interface GesturePrefs {
  mode: GestureMode;
  view: GestureView;
  /** Ya vio la bienvenida (la cámara la primera vez que prende los gestos). */
  welcomed: boolean;
}

export const PREFS_KEY = "flow-aura:gestures:prefs";
export const DEFAULT_PREFS: GesturePrefs = { mode: "focus", view: "camera", welcomed: false };

let prefs: GesturePrefs | null = null;
const prefListeners = new Set<() => void>();

function readPrefs(): GesturePrefs {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? "null");
    if (!parsed || typeof parsed !== "object") return DEFAULT_PREFS;
    const { mode, view, welcomed } = parsed as Partial<GesturePrefs>;
    return {
      mode: mode === "pointer" ? "pointer" : "focus",
      view: view === "hand" ? "hand" : "camera",
      welcomed: welcomed === true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/** Preferencias de los gestos en este dispositivo. */
export function loadGesturePrefs(): GesturePrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  prefs ??= readPrefs();
  return prefs;
}

export function saveGesturePrefs(patch: Partial<GesturePrefs>): GesturePrefs {
  const next = { ...loadGesturePrefs(), ...patch };
  prefs = next;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // Sin almacenamiento: duran hasta recargar.
  }
  prefListeners.forEach((listener) => listener());
  return next;
}

function subscribePrefs(listener: () => void): () => void {
  prefListeners.add(listener);
  return () => prefListeners.delete(listener);
}

export function useGesturePrefs(): GesturePrefs {
  return useSyncExternalStore(subscribePrefs, loadGesturePrefs, () => DEFAULT_PREFS);
}

/** Solo para los tests: olvida lo leído. */
export function resetGesturePrefsCache(): void {
  prefs = null;
}
