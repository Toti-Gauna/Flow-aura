import { parseEnv, type Env } from "@/lib/env";

import { MockContentProvider } from "./mock/provider";
import { TmdbContentProvider } from "./tmdb/provider";
import type { ContentProvider } from "./types";

export * from "./types";
export { MockContentProvider } from "./mock/provider";
export { TMDB_ATTRIBUTION, TmdbContentProvider } from "./tmdb/provider";

export interface ContentProviderOverrides {
  fetcher?: typeof fetch;
  now?: () => Date;
}

/**
 * Elige el proveedor según el entorno. Sin configuración usa el mock local: `pnpm dev`
 * funciona sin variables. `CONTENT_PROVIDER=tmdb` exige `TMDB_API_KEY`.
 * Uso en servidor (el adaptador TMDB extrae el aura con sharp).
 */
export function createContentProvider(
  env: Env = parseEnv(),
  overrides: ContentProviderOverrides = {},
): ContentProvider {
  const assetBase = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const mock = new MockContentProvider({ assetBase, now: overrides.now });
  const choice = env.CONTENT_PROVIDER ?? (env.TMDB_API_KEY ? "tmdb" : "mock");
  if (choice === "mock") return mock;
  if (!env.TMDB_API_KEY) {
    throw new Error(
      "CONTENT_PROVIDER=tmdb necesita TMDB_API_KEY (clave v3 o token de lectura v4).",
    );
  }
  return new TmdbContentProvider({
    apiKey: env.TMDB_API_KEY,
    language: env.TMDB_LANGUAGE,
    region: env.TMDB_REGION,
    fetcher: overrides.fetcher,
    now: overrides.now,
    live: mock,
  });
}

let shared: ContentProvider | undefined;

/** Proveedor compartido del proceso. */
export function getContentProvider(): ContentProvider {
  shared ??= createContentProvider();
  return shared;
}
