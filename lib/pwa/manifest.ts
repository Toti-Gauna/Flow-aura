import type { MetadataRoute } from "next";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const slash = process.env.NEXT_PUBLIC_TRAILING_SLASH === "1" ? "/" : "";
const page = (path: string) => `${base}${path}${slash}`;

/**
 * Manifest de la PWA (docs/PWA.md), servido en `/manifest.webmanifest` por
 * `app/manifest.webmanifest/route.server.ts` (build con servidor) y `route.static.ts` (sitio
 * estático): Next no admite `dynamic` con Cache Components y el export estático lo exige. Uno
 * para los dos idiomas: abre la Home y el script de
 * idioma lleva al inglés a quien lo eligió. Los accesos directos van en español (los
 * lanzadores no permiten elegirlos por idioma).
 */
export function pwaManifest(): MetadataRoute.Manifest {
  return {
    id: `${base}/`,
    name: "Aura",
    short_name: "Aura",
    description: "Streaming premium con TV en vivo y contenido on demand.",
    lang: "es-AR",
    dir: "ltr",
    start_url: page("/home"),
    scope: `${base}/`,
    display: "standalone",
    background_color: "#07070b",
    theme_color: "#07070b",
    categories: ["entertainment"],
    icons: [
      { src: `${base}/icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${base}/icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: `${base}/icons/maskable-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "En vivo", url: page("/live") },
      { name: "Buscar", url: page("/search") },
      { name: "Mi Lista", url: page("/my-list") },
      { name: "Aura Flow", url: page("/games/aura-flow") },
    ],
  };
}

/** URL del manifest, para el `<link rel="manifest">` del layout. */
export const MANIFEST_URL = `${base}/manifest.webmanifest`;

/** Respuesta del route handler del manifest. */
export function manifestResponse(): Response {
  return Response.json(pwaManifest(), {
    headers: { "content-type": "application/manifest+json; charset=utf-8" },
  });
}
