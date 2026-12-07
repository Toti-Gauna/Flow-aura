"use client";

import { useReducedMotionConfig } from "motion/react";

/**
 * `true` si hay que reducir el movimiento: combina prefers-reduced-motion con lo que
 * fuerce <MotionProvider reducedMotion>. Durante SSR devuelve `false`.
 */
export function usePrefersReducedMotion(): boolean {
  return useReducedMotionConfig() ?? false;
}
