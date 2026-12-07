/**
 * Demo estática (GitHub Pages): no hay servidor de salas. La pestaña de la TV hospeda la
 * sala y los "celulares" son otras pestañas del mismo navegador (`BroadcastChannel`).
 * Se activa al compilar con `NEXT_PUBLIC_AURA_FLOW_DEMO=1`.
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_AURA_FLOW_DEMO === "1";

/** Prefijo de rutas cuando el sitio vive en una subcarpeta (`/<repo>` en GitHub Pages). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Ruta del celular para una sala, sin el prefijo (`next/link` y el router lo agregan).
 * La demo es un sitio estático: no puede tener una página por código, así que va en la query.
 */
export function phonePath(code: string, demo: boolean = DEMO_MODE): string {
  return demo ? `/j/?code=${code}` : `/j/${code}`;
}
