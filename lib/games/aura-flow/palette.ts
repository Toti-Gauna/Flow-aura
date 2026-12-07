import { PALETTE_SIZE } from "./constants";

/**
 * Colores de aura de los jugadores (avatar y tinta). Cada uno tiene nombre para que
 * nunca dependa solo del color (accesibilidad y daltonismo).
 */
export const AURA_PALETTE = [
  { name: "Violeta", hex: "#7b5cff" },
  { name: "Magenta", hex: "#e040fb" },
  { name: "Cian", hex: "#22d3ee" },
  { name: "Verde", hex: "#34d399" },
  { name: "Ámbar", hex: "#fbbf24" },
  { name: "Coral", hex: "#fb7185" },
  { name: "Azul", hex: "#60a5fa" },
  { name: "Lima", hex: "#a3e635" },
] as const satisfies readonly { name: string; hex: string }[];

export type AuraColor = (typeof AURA_PALETTE)[number];

export function auraColor(index: number): AuraColor {
  const safe = ((Math.trunc(index) % PALETTE_SIZE) + PALETTE_SIZE) % PALETTE_SIZE;
  return AURA_PALETTE[safe]!;
}
