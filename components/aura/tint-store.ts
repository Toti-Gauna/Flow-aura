import type { AuraPalette } from "@/lib/aura";

/**
 * Re-tinción de la app. Dos fuentes, en orden de prioridad:
 * - foco: el título enfocado o con hover (pasajero);
 * - página: el título protagonista de la pantalla (el slide del hero, la ficha).
 * Sin ninguna, vuelve al aura de marca. Escribe las variables en el elemento del scope.
 */

/** Pausa antes de soltar el foco: al pasar de una tarjeta a otra no vuelve a la página. */
export const FOCUS_RELEASE_MS = 220;

interface TintState {
  element: HTMLElement | null;
  page: AuraPalette | null;
  focus: { owner: symbol; palette: AuraPalette } | null;
  release: ReturnType<typeof setTimeout> | null;
}

const state: TintState = { element: null, page: null, focus: null, release: null };
const VARS = ["--aura-1", "--aura-2", "--aura-3"] as const;

function apply(): void {
  const { element } = state;
  if (!element) return;
  const palette = state.focus?.palette ?? state.page;
  VARS.forEach((name, index) => {
    if (palette) element.style.setProperty(name, palette[index] ?? null);
    else element.style.removeProperty(name);
  });
  element.dataset.auraTinted = palette ? "true" : "false";
}

export function attachTintScope(element: HTMLElement | null): void {
  state.element = element;
  apply();
}

export function setPageAura(palette: AuraPalette | null): void {
  state.page = palette;
  apply();
}

export function setFocusAura(owner: symbol, palette: AuraPalette): void {
  if (state.release) clearTimeout(state.release);
  state.release = null;
  state.focus = { owner, palette };
  apply();
}

/** Suelta el foco de `owner` (si sigue siendo suyo) tras una pausa corta. */
export function releaseFocusAura(owner: symbol, immediate = false): void {
  if (state.focus?.owner !== owner) return;
  if (state.release) clearTimeout(state.release);
  const release = () => {
    state.release = null;
    if (state.focus?.owner !== owner) return;
    state.focus = null;
    apply();
  };
  if (immediate) release();
  else state.release = setTimeout(release, FOCUS_RELEASE_MS);
}

/** Al cambiar de pantalla: sin foco ni página, aura de marca. */
export function resetAura(): void {
  if (state.release) clearTimeout(state.release);
  state.release = null;
  state.focus = null;
  state.page = null;
  apply();
}

/** Paleta efectiva (tests y depuración). */
export function currentAura(): AuraPalette | null {
  return state.focus?.palette ?? state.page;
}
