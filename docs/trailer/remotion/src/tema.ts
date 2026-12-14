/**
 * Colores, tipografías y logo copiados de la app (este paquete no importa código de la app):
 *
 * - colores: `lib/design/tokens.ts` (espejo de `app/globals.css`);
 * - movimiento: `lib/motion/tokens.ts` (easings);
 * - logo: `AURA_LOGO` de `components/brand/aura-logo.tsx`.
 *
 * Si la marca cambia en la app, se actualiza acá a mano.
 */
import { Easing } from "remotion";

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
  warning: "#fbbf24",
  live: "#ff3b5c",
} as const;

/** Aura por defecto (marca): teal, cian y violeta. */
export const AURA = [color.brandTeal, color.brandCyan, color.brandViolet] as const;
export type Aura = readonly [string, string, string];

/** Gradiente de marca para texto y bordes. */
export const GRADIENTE = `linear-gradient(100deg, ${AURA[0]} 0%, ${AURA[1]} 52%, ${AURA[2]} 100%)`;

export const fuente = {
  texto: "Inter, system-ui, sans-serif",
  display: "Outfit, Inter, system-ui, sans-serif",
} as const;

/** Radios de la app (px a 1x): sm 6 · md 12 · lg 20 · xl 28. */
export const radio = { sm: 6, md: 12, lg: 20, xl: 28 } as const;

/** Easings de la app (`lib/motion/tokens.ts`). */
export const ease = {
  standard: Easing.bezier(0.2, 0, 0, 1),
  emphasized: Easing.bezier(0.05, 0.7, 0.1, 1),
  exit: Easing.bezier(0.3, 0, 1, 1),
  spring: Easing.bezier(0.34, 1.36, 0.64, 1),
} as const;

/** Geometría del wordmark "flow aura" (copiada de `components/brand/aura-logo.tsx`). */
const AURA_X = 344;
export const AURA_LOGO = {
  viewBox: "0 0 702 140",
  width: 702,
  height: 140,
  stroke: 22,
  strokes: [
    "M427 54 V116",
    "M462 54 V84 C462 103 474 116 490 116 C506 116 518 103 518 84",
    "M518 54 V116",
    "M554 116 V54",
    "M554 84 C554 64 566 54 582 54 H588",
    "M681 85 A31 31 0 1 0 619 85 A31 31 0 1 0 681 85",
    "M681 54 V116",
  ],
  ring: { cx: 52 + AURA_X, cy: 85, r: 31, stroke: 20 },
  play: "M391 75 L391 95 L408 85 Z",
  flow: {
    stroke: 16,
    strokes: [
      "M33 119 V47 A26 26 0 0 1 59 21",
      "M18 51 H55",
      "M85 21 V119",
      "M181 85 A34 34 0 1 0 113 85 A34 34 0 1 0 181 85",
      "M209 51 V93 A26 26 0 0 0 261 93 V51",
      "M261 93 A26 26 0 0 0 313 93 V51",
    ],
  },
  halo: {
    stroke: 5,
    arcs: ["M350.1 111.5 A53 53 0 0 1 414.1 35.2", "M441.9 58.5 A53 53 0 0 1 422.5 130.9"],
  },
} as const;

/** Paletas (aura) de los títulos que aparecen en las capturas, para teñir el fondo. */
export const auras: Record<string, Aura> = {
  marca: AURA,
  lumen: ["#8b5cf6", "#d946ef", "#14b8a6"],
  frecuencia: ["#fb7185", "#f43f5e", "#a855f7"],
  litoral: ["#a855f7", "#14b8a6", "#6366f1"],
  latido: ["#3b82f6", "#22d3ee", "#6366f1"],
  cordillera: ["#8b5cf6", "#c084fc", "#14b8a6"],
  neon: ["#e040fb", "#ec4899", "#22d3ee"],
  vivo: ["#ff3b5c", "#7b5cff", "#00ddb3"],
  juego: ["#f59e0b", "#ec4899", "#7b5cff"],
  noche: ["#7b5cff", "#e040fb", "#22d3ee"],
  fiordo: ["#fb923c", "#22d3ee", "#34d399"],
  senas: ["#8b5cf6", "#00ddb3", "#fbbf24"],
};
