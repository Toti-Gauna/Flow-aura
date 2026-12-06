import { z } from "zod";

/**
 * Variables de entorno validadas. En la Fase 1 todas son opcionales:
 * la app debe arrancar sin ningún .env. Se vuelven obligatorias por feature
 * en las fases que las usan (base de datos en Fase 3, auth en Fase 9, etc.).
 */
const schema = z.object({
  NEXT_PUBLIC_APP_URL: z.url().optional(),
  DATABASE_URL: z.string().min(1).optional(),
  TMDB_API_KEY: z.string().min(1).optional(),
  AUTH_SECRET: z.string().min(16).optional(),
  REDIS_URL: z.string().min(1).optional(),
  /** Servicio realtime de Aura Flow (ws:// o wss://). Por defecto, ws://localhost:4001. */
  NEXT_PUBLIC_REALTIME_URL: z
    .url({ protocol: /^wss?$/, error: "Debe ser una URL ws:// o wss://" })
    .optional(),
});

export type Env = z.infer<typeof schema>;

type EnvSource = Record<string, string | undefined>;

/** Convierte strings vacíos (`FOO=`) en `undefined` antes de validar. */
function blankToUndefined(source: EnvSource): Record<string, string | undefined> {
  return Object.fromEntries(Object.entries(source).map(([k, v]) => [k, v === "" ? undefined : v]));
}

export function parseEnv(source: EnvSource = process.env): Env {
  const result = schema.safeParse(blankToUndefined(source));
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Variables de entorno inválidas:\n${details}`);
  }
  return result.data;
}

export const env: Env = parseEnv();
