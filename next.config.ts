import type { NextConfig } from "next";

import { privateDevOriginPatterns } from "./lib/games/aura-flow/network";

/**
 * `AURA_FLOW_STATIC_EXPORT=1` arma la demo estática para GitHub Pages (`pnpm build:pages`):
 * sitio exportado en `out/`, sin servidor de salas y sin las rutas que necesitan uno.
 * Esas rutas usan la extensión `.server.tsx` / `.server.ts` y solo se incluyen en el build
 * con servidor; las que solo existen en el sitio estático usan `.static.ts`.
 */
const staticExport = process.env.AURA_FLOW_STATIC_EXPORT === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

/**
 * Cuentas (docs/ACCOUNTS.md): `server` (API + Postgres) cuando el build tiene servidor y
 * base; si no, `device` (cuentas guardadas en el navegador, la demo de GitHub Pages).
 * Fuera del sitio estático (que no tiene API), `NEXT_PUBLIC_ACCOUNTS_BACKEND` lo fuerza.
 */
const accountsBackend = staticExport
  ? "device"
  : process.env.NEXT_PUBLIC_ACCOUNTS_BACKEND || (process.env.DATABASE_URL ? "server" : "device");

const pageExtensions = ["tsx", "ts", "jsx", "js"];

/**
 * Versión del deploy para el service worker (docs/PWA.md): el commit en CI y la hora del
 * build en local. Cada versión registra otra URL del worker, así el navegador lo actualiza.
 */
const appVersion = process.env.GITHUB_SHA?.slice(0, 12) || `local-${Date.now().toString(36)}`;

/**
 * Idiomas (docs/I18N.md): todas las rutas viven en `app/[lang]`. El español va sin prefijo
 * (`/home` se sirve desde `/es/home`) y el inglés con `/en`. Con servidor lo resuelven estas
 * reglas; en el sitio estático, `scripts/pages-locales.mjs` mueve el español a la raíz.
 * Las reglas corren después de los archivos de `public/` y de `_next`, y antes de las rutas
 * dinámicas (por eso `/home` no se confunde con un `[lang]` desconocido).
 */
const localeRouting: Pick<NextConfig, "rewrites" | "redirects"> = {
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [
        { source: "/", destination: "/es" },
        { source: "/:path((?!en(?:/|$)|es(?:/|$)|_|api/).+)", destination: "/es/:path" },
      ],
      fallback: [],
    };
  },
  async redirects() {
    return [
      { source: "/es", destination: "/", permanent: true },
      { source: "/es/:path*", destination: "/:path*", permanent: true },
    ];
  },
};

const nextConfig: NextConfig = {
  // Aura Flow: los celulares abren el servidor de desarrollo por la IP de la red local.
  allowedDevOrigins: privateDevOriginPatterns(),
  env: {
    NEXT_PUBLIC_ACCOUNTS_BACKEND: accountsBackend,
    NEXT_PUBLIC_APP_VERSION: appVersion,
    NEXT_PUBLIC_TRAILING_SLASH: staticExport ? "1" : "0",
  },
  // 404 de las direcciones que no son de ninguna ruta (el layout raíz está en `[lang]`).
  experimental: { globalNotFound: true },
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
        pageExtensions: [...pageExtensions, "static.ts"],
        // Cache Components y Partial Prefetching todavía no funcionan con `output: "export"`.
        cacheComponents: false,
        partialPrefetching: false,
      }
    : {
        ...localeRouting,
        cacheComponents: true,
        partialPrefetching: true,
        // Pósters y fondos del proveedor TMDB (opcional). El arte del mock es local.
        images: { remotePatterns: [new URL("https://image.tmdb.org/t/p/**")] },
        pageExtensions: [...pageExtensions, "server.tsx", "server.ts"],
      }),
};

export default nextConfig;
