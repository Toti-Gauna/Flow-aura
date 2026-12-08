import { parseEnv, type Env } from "@/lib/env";

import { ClosedCatalogProvider } from "./closed-catalog";
import { MockContentProvider } from "./mock/provider";
import { TMDB_PLACEHOLDERS, TmdbContentProvider } from "./tmdb/provider";
import type { ContentProvider } from "./types";

export * from "./types";
export { MockContentProvider } from "./mock/provider";
export { TMDB_ATTRIBUTION, TmdbContentProvider } from "./tmdb/provider";
export { ClosedCatalogProvider } from "./closed-catalog";

export interface ContentProviderOverrides {
  fetcher?: typeof fetch;
  now?: () => Date;
  /** Sitio estático (`pnpm build:pages`): el catálogo de TMDB queda cerrado. */
  staticExport?: boolean;
  /** Build de producción: cachea las respuestas de TMDB en disco. */
  building?: boolean;
}

/**
 * Elige el proveedor según el entorno. Sin configuración usa el mock local: `pnpm dev`
 * funciona sin variables. `CONTENT_PROVIDER=tmdb` exige `TMDB_API_KEY` o `TMDB_SNAPSHOT`.
 * Uso en servidor (el adaptador TMDB extrae el aura con sharp).
 */
export function createContentProvider(
  env: Env = parseEnv(),
  overrides: ContentProviderOverrides = {},
): ContentProvider {
  const assetBase = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const mock = new MockContentProvider({ assetBase, now: overrides.now });
  const choice = env.CONTENT_PROVIDER ?? (env.TMDB_API_KEY || env.TMDB_SNAPSHOT ? "tmdb" : "mock");
  if (choice === "mock") return mock;
  if (!env.TMDB_API_KEY && !env.TMDB_SNAPSHOT) {
    throw new Error(
      "CONTENT_PROVIDER=tmdb necesita TMDB_API_KEY (clave v3 o token de lectura v4) o TMDB_SNAPSHOT.",
    );
  }
  if (env.TMDB_SNAPSHOT_RECORD === "1" && !(env.TMDB_API_KEY && env.TMDB_SNAPSHOT)) {
    throw new Error("Grabar el snapshot necesita TMDB_API_KEY y TMDB_SNAPSHOT.");
  }
  const staticExport = overrides.staticExport ?? process.env.AURA_FLOW_STATIC_EXPORT === "1";
  const building = overrides.building ?? process.env.NEXT_PHASE === "phase-production-build";
  const tmdb = new TmdbContentProvider({
    apiKey: env.TMDB_API_KEY,
    language: env.TMDB_LANGUAGE,
    region: env.TMDB_REGION,
    apiUrl: env.TMDB_API_URL,
    imagesUrl: env.TMDB_IMAGES_URL,
    cacheDir: building ? `${process.cwd()}/.next/cache/tmdb` : undefined,
    snapshot: env.TMDB_SNAPSHOT
      ? {
          dir: env.TMDB_SNAPSHOT.startsWith("/")
            ? env.TMDB_SNAPSHOT
            : `${process.cwd()}/${env.TMDB_SNAPSHOT}`,
          mode: env.TMDB_SNAPSHOT_RECORD === "1" ? "record" : "read",
        }
      : undefined,
    fetcher: overrides.fetcher,
    now: overrides.now,
    live: mock,
    placeholders: {
      poster: `${assetBase}${TMDB_PLACEHOLDERS.poster}`,
      backdrop: `${assetBase}${TMDB_PLACEHOLDERS.backdrop}`,
    },
  });
  return staticExport ? new ClosedCatalogProvider(tmdb) : tmdb;
}

let shared: ContentProvider | undefined;

/** Proveedor compartido del proceso. */
export function getContentProvider(): ContentProvider {
  shared ??= createContentProvider();
  return shared;
}
