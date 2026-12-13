"use client";

import { useCallback, useEffect, useRef } from "react";

/** Aceleración (m/s², con gravedad) a partir de la cual cuenta como sacudida. */
const SHAKE_THRESHOLD = 24;
const SHAKE_COOLDOWN_MS = 1200;

type MotionPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

/**
 * Agitar el celular (`devicemotion`). `onShake` se llama como mucho una vez cada 1,2 s y solo
 * con `enabled`. En iOS el sensor pide permiso desde un gesto: `arm()` lo solicita (llamalo
 * en el toque de un botón); en el resto no hace falta. El botón es siempre el camino seguro.
 */
export function useShake(onShake: () => void, enabled: boolean): { arm(): void } {
  const handler = useRef(onShake);
  useEffect(() => {
    handler.current = onShake;
  });
  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !("DeviceMotionEvent" in window)) return;
    let last = 0;
    const listen = (event: DeviceMotionEvent) => {
      const a = event.accelerationIncludingGravity;
      if (!a) return;
      const magnitude = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0);
      const now = Date.now();
      if (magnitude > SHAKE_THRESHOLD && now - last > SHAKE_COOLDOWN_MS) {
        last = now;
        handler.current();
      }
    };
    window.addEventListener("devicemotion", listen);
    return () => window.removeEventListener("devicemotion", listen);
  }, [enabled]);
  const arm = useCallback(() => {
    if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) return;
    const request = (window.DeviceMotionEvent as unknown as MotionPermission).requestPermission;
    if (typeof request === "function") void request().catch(() => undefined);
  }, []);
  return { arm };
}

/** Vibración corta del celular, si el navegador la tiene. */
export function buzz(pattern: number | number[]): void {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    // Sin vibración: no pasa nada.
  }
}
