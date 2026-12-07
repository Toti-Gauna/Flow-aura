"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

import { durationSec, easing } from "@/lib/motion/tokens";

export type ReducedMotionSetting = "user" | "always" | "never";

export interface MotionProviderProps {
  /**
   * "user" respeta prefers-reduced-motion del sistema; "always"/"never" lo fuerzan
   * (Storybook, tests y la preferencia propia de la app).
   */
  reducedMotion?: ReducedMotionSetting;
  children: ReactNode;
}

/** Configura `motion` con la transición por defecto de los tokens. */
export function MotionProvider({ reducedMotion = "user", children }: MotionProviderProps) {
  return (
    <MotionConfig
      reducedMotion={reducedMotion}
      transition={{ duration: durationSec.base, ease: easing.standard }}
    >
      {children}
    </MotionConfig>
  );
}
