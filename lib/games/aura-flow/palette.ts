import type { Locale } from "@/lib/i18n/locales";

import { PALETTE_SIZE } from "./constants";

/**
 * Colores de aura de los jugadores (avatar y tinta). Cada uno tiene nombre para que
 * nunca dependa solo del color (accesibilidad y daltonismo).
 */
export const AURA_PALETTE = [
  { name: { es: "Violeta", en: "Violet" }, hex: "#7b5cff" },
  { name: { es: "Magenta", en: "Magenta" }, hex: "#e040fb" },
  { name: { es: "Cian", en: "Cyan" }, hex: "#22d3ee" },
  { name: { es: "Verde", en: "Green" }, hex: "#34d399" },
  { name: { es: "Ámbar", en: "Amber" }, hex: "#fbbf24" },
  { name: { es: "Coral", en: "Coral" }, hex: "#fb7185" },
  { name: { es: "Azul", en: "Blue" }, hex: "#60a5fa" },
  { name: { es: "Lima", en: "Lime" }, hex: "#a3e635" },
] as const satisfies readonly { name: Readonly<Record<Locale, string>>; hex: string }[];

export type AuraColor = (typeof AURA_PALETTE)[number];

export function auraColor(index: number): AuraColor {
  const safe = ((Math.trunc(index) % PALETTE_SIZE) + PALETTE_SIZE) % PALETTE_SIZE;
  return AURA_PALETTE[safe]!;
}
