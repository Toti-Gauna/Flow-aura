/** Feedback háptico corto (mobile). Sin soporte o con movimiento reducido no hace nada. */
export function haptic(pattern: number | number[] = 8): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  navigator.vibrate(pattern);
}
