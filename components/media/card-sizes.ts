/**
 * Medidas de las tarjetas, en un módulo sin "use client": las usan también los Server
 * Components (precarga de la fila siguiente).
 */

/** `sizes` de cada formato (px de CSS: en TV el rem vale 24 px). */
export const CARD_SIZES = {
  poster: "(min-width: 1800px) 320px, (min-width: 1024px) 180px, 160px",
  landscape: "(min-width: 1800px) 560px, (min-width: 1024px) 320px, 288px",
} as const;

/** Anchos estimados (px) para el rail virtualizado antes de medir. */
export const CARD_ESTIMATE = {
  poster: 188,
  landscape: 332,
  top10: 260,
  channel: 332,
  collection: 332,
  upcoming: 188,
} as const;
