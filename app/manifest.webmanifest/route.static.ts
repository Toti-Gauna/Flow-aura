import { manifestResponse } from "@/lib/pwa/manifest";

/** El sitio estático (`output: "export"`) solo genera route handlers marcados como estáticos. */
export const dynamic = "force-static";

/** Manifest de la PWA en el sitio estático de GitHub Pages. */
export function GET(): Response {
  return manifestResponse();
}
