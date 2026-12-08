"use client";

import { usePrefersReducedMotion } from "@/components/motion";
import { useCapabilityFeatures, type CapabilityFeatures } from "@/lib/device";

export type TrailerPolicy = CapabilityFeatures["trailers"];

/** Con movimiento reducido no hay trailers automáticos en ningún equipo. */
export function trailerPolicy(features: CapabilityFeatures, reducedMotion: boolean): TrailerPolicy {
  return reducedMotion ? "never" : features.trailers;
}

/** Formatos que el navegador reproduce con <video> o con Shaka (no páginas de YouTube). */
export function isPlayableVideo(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const { pathname } = new URL(url, "https://flow-aura.local");
    return /\.(m3u8|mpd|mp4|webm)$/i.test(pathname);
  } catch {
    return false;
  }
}

/**
 * Espera antes de arrancar un trailer: en `autoplay` la indicada; en `long-focus` (tier
 * balanced) solo tras un foco prolongado; en `never`, nunca (`null`).
 */
export function trailerDelay(policy: TrailerPolicy, autoplayMs: number, longFocusMs: number) {
  if (policy === "autoplay") return autoplayMs;
  if (policy === "long-focus") return longFocusMs;
  return null;
}

export function useTrailerPolicy(): TrailerPolicy {
  return trailerPolicy(useCapabilityFeatures(), usePrefersReducedMotion());
}
