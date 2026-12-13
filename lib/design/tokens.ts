/**
 * Tokens de diseño para uso en JS (canvas, WebGL, shaders, cálculos).
 * La fuente de verdad es el bloque @theme de app/globals.css;
 * tests/unit/tokens-sync.test.ts valida que estos valores coincidan.
 */

export const color = {
  bg: "#07070b",
  surface1: "#0e0e16",
  surface2: "#151522",
  surface3: "#1e1e30",
  textPrimary: "#f5f5fa",
  textSecondary: "#a1a1b5",
  brandTeal: "#00ddb3",
  brandViolet: "#7b5cff",
  brandMagenta: "#e040fb",
  brandCyan: "#22d3ee",
  success: "#34d399",
  warning: "#fbbf24",
  danger: "#f43f5e",
  live: "#ff3b5c",
} as const;

/** Radios en píxeles. */
export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  xl: 28,
} as const;

/** Aura por defecto (marca). En runtime se reemplaza por la paleta del título. */
export const defaultAura = [color.brandTeal, color.brandCyan, color.brandViolet] as const;

export type ColorToken = keyof typeof color;
export type RadiusToken = keyof typeof radius;
