/**
 * Anillo de foco. El contorno de 3px del color del aura sale de `:focus-visible`
 * (globals.css); los controles lo repiten como utilidad para que gane contra cualquier
 * `outline-*` propio del componente. En TV es más grueso y separado (se lee a 3 metros).
 * No hay sombras ni glow: el foco es un contorno nítido.
 */
export const focusRing =
  "focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-aura-1 tv:focus-visible:outline-4 tv:focus-visible:outline-offset-4";

/** @deprecated Nombre anterior (cuando el foco era un glow). Usá `focusRing`. */
export const focusGlow = focusRing;
