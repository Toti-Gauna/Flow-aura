import { contrastRatio, hexToOklch, oklchToHex } from "./color";

/** AA para texto normal; AA texto grande y componentes de UI = 3. */
export const AA_TEXT = 4.5;
export const AA_LARGE = 3;

/**
 * Ajusta la luminosidad (OKLCH) de `color` hasta lograr `min` de contraste contra
 * `background`, conservando tono y croma. Se aleja del fondo: aclara sobre fondos
 * oscuros y oscurece sobre claros. Si ya cumple, lo devuelve igual.
 */
export function ensureContrast(color: string, background: string, min: number = AA_TEXT): string {
  if (contrastRatio(color, background) >= min) return color.toLowerCase();
  const base = hexToOklch(color);
  const bg = hexToOklch(background);
  const lighten = bg.l < 0.6;
  let low = base.l;
  let high = lighten ? 1 : 0;
  // Búsqueda binaria del ajuste mínimo que cumple.
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (contrastRatio(oklchToHex({ ...base, l: mid }), background) >= min) high = mid;
    else low = mid;
  }
  const adjusted = oklchToHex({ ...base, l: high });
  if (contrastRatio(adjusted, background) >= min) return adjusted;
  return lighten ? "#ffffff" : "#000000";
}

/** Color de texto legible (claro u oscuro de la marca) sobre un fondo dado. */
export function readableOn(background: string, light = "#f5f5fa", dark = "#07070b"): string {
  return contrastRatio(light, background) >= contrastRatio(dark, background) ? light : dark;
}
