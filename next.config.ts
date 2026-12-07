import type { NextConfig } from "next";

import { privateDevOriginPatterns } from "./lib/games/aura-flow/network";

/**
 * `AURA_FLOW_STATIC_EXPORT=1` arma la demo estática para GitHub Pages (`pnpm build:pages`):
 * sitio exportado en `out/`, sin servidor de salas y sin las rutas que necesitan uno.
 * Esas rutas usan la extensión `.server.tsx` / `.server.ts` y solo se incluyen en el build
 * con servidor.
 */
const staticExport = process.env.AURA_FLOW_STATIC_EXPORT === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const pageExtensions = ["tsx", "ts", "jsx", "js"];

const nextConfig: NextConfig = {
  // Aura Flow: los celulares abren el servidor de desarrollo por la IP de la red local.
  allowedDevOrigins: privateDevOriginPatterns(),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  ...(staticExport
    ? {
        output: "export",
        basePath,
        // GitHub Pages sirve `carpeta/index.html`: cada ruta es una carpeta.
        trailingSlash: true,
        images: { unoptimized: true },
        pageExtensions,
        // Cache Components y Partial Prefetching todavía no funcionan con `output: "export"`.
        cacheComponents: false,
        partialPrefetching: false,
      }
    : {
        cacheComponents: true,
        partialPrefetching: true,
        // Pósters y fondos del proveedor TMDB (opcional). El arte del mock es local.
        images: { remotePatterns: [new URL("https://image.tmdb.org/t/p/**")] },
        pageExtensions: [...pageExtensions, "server.tsx", "server.ts"],
      }),
};

export default nextConfig;
