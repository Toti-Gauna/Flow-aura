/**
 * Sitio estático (GitHub Pages, `pnpm build:pages`): no puede tener una página por código
 * de sala, así que el celular entra por `/j/?code=`. Se activa con
 * `NEXT_PUBLIC_AURA_FLOW_STATIC=1`.
 */
export const STATIC_SITE = process.env.NEXT_PUBLIC_AURA_FLOW_STATIC === "1";

/**
 * Demo sin servidor de salas: la pestaña de la TV hospeda la sala y los "celulares" son
 * otras pestañas del mismo navegador (`BroadcastChannel`). Se fuerza con
 * `NEXT_PUBLIC_AURA_FLOW_DEMO=1`, y es lo que arma un sitio estático sin
 * `NEXT_PUBLIC_REALTIME_URL`. Con esa URL, el sitio estático juega contra el servicio real.
 */
export const DEMO_MODE =
  process.env.NEXT_PUBLIC_AURA_FLOW_DEMO === "1" ||
  (STATIC_SITE && !process.env.NEXT_PUBLIC_REALTIME_URL);

/** Prefijo de rutas cuando el sitio vive en una subcarpeta (`/<repo>` en GitHub Pages). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Ruta del celular para una sala, sin el prefijo (`next/link` y el router lo agregan). */
export function phonePath(code: string, staticSite: boolean = STATIC_SITE || DEMO_MODE): string {
  return staticSite ? `/j/?code=${code}` : `/j/${code}`;
}
