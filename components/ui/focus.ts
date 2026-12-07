/**
 * Glow de foco. El outline de 3px sale de :focus-visible (globals.css), pero la sombra de
 * la capa base pierde contra cualquier `shadow-*` o `glass` del componente: los controles
 * la repiten como utilidad. En TV el glow es más amplio.
 */
export const focusGlow = "focus-visible:shadow-glow-md tv:focus-visible:shadow-glow-lg";
