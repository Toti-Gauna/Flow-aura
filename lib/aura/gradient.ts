import type { CSSProperties } from "react";

import type { AuraPalette } from "./extract";

/** Gradiente de marca con los colores del aura (mismo reparto que --gradient-aura). */
export function auraGradient(palette: AuraPalette, angle = 135): string {
  const [a, b, c] = palette;
  return `linear-gradient(${angle}deg, ${a} 0%, ${b} 55%, ${c} 100%)`;
}

/** Halo radial para fondos de hero/detalle: el arte "emana" su color. */
export function auraGlow(palette: AuraPalette, strength = 0.45): string {
  const [a, b] = palette;
  const pct = Math.round(strength * 100);
  return [
    `radial-gradient(60% 50% at 20% 20%, color-mix(in oklab, ${a} ${pct}%, transparent), transparent 70%)`,
    `radial-gradient(50% 45% at 85% 30%, color-mix(in oklab, ${b} ${Math.round(pct * 0.8)}%, transparent), transparent 70%)`,
  ].join(", ");
}

export type AuraVars = Record<"--aura-1" | "--aura-2" | "--aura-3" | "--gradient-aura", string>;

/** Variables CSS que re-tiñen un subárbol (o la página) con el aura de un título. */
export function auraVars(palette: AuraPalette): AuraVars {
  return {
    "--aura-1": palette[0],
    "--aura-2": palette[1],
    "--aura-3": palette[2],
    "--gradient-aura": auraGradient(palette),
  };
}

/** `style` listo para un elemento: <section style={auraStyle(title.palette)}>. */
export function auraStyle(palette: AuraPalette): CSSProperties {
  return auraVars(palette) as CSSProperties;
}

/**
 * Placeholder de imagen con el aura (data URL SVG): mientras carga el arte se ve un
 * degradado oscuro con sus colores, no un bloque gris.
 */
export function auraPlaceholder(palette: AuraPalette): `data:image/svg+xml;base64,${string}` {
  const [a, b, c] = palette;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 12"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}" stop-opacity=".45"/><stop offset=".55" stop-color="${b}" stop-opacity=".25"/><stop offset="1" stop-color="${c}" stop-opacity=".35"/></linearGradient></defs><rect width="8" height="12" fill="#0e0e16"/><rect width="8" height="12" fill="url(#g)"/></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}
