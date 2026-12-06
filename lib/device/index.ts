"use client";

/**
 * Detección de plataforma y capacidad. STUB de la Fase 1:
 * la implementación real (user agent de TV, GPU, benchmark de frames,
 * saveData, reduced-motion) llega en la Fase 4.
 */

export type DeviceTier = "tv" | "mobile" | "desktop";
export type Capability = "ultra" | "high" | "balanced" | "lite";

/** Plataforma actual. Hasta la Fase 4 siempre devuelve "desktop". */
export function useDeviceTier(): DeviceTier {
  return "desktop";
}

/** Nivel de capacidad gráfica. Hasta la Fase 4 siempre devuelve "high". */
export function useCapability(): Capability {
  return "high";
}
