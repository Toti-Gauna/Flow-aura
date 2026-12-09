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
  /** Origen del catálogo. Sin valor: TMDB si hay clave o snapshot, si no el mock local. */
  CONTENT_PROVIDER: z.enum(["mock", "tmdb"]).optional(),
  /** Idioma de TMDB (por defecto es-MX) y país para estrenos y calificaciones (AR). */
  TMDB_LANGUAGE: z
    .string()
    .regex(/^[a-z]{2}-[A-Z]{2}$/, "Formato xx-XX")
    .optional(),
  TMDB_REGION: z
    .string()
    .regex(/^[A-Z]{2}$/, "Código de país ISO de 2 letras")
    .optional(),
  /** Otra URL base para la API y las imágenes de TMDB (un proxy propio o pruebas). */
  TMDB_API_URL: z.url().optional(),
  TMDB_IMAGES_URL: z.url().optional(),
  /**
   * Carpeta con el snapshot de TMDB versionado (por ejemplo, `content/tmdb`). Con ella, el
   * catálogo de TMDB funciona sin clave: es lo que publica GitHub Pages.
   */
  TMDB_SNAPSHOT: z.string().min(1).optional(),
  /** `1` graba el snapshot (`pnpm tmdb:snapshot`): cada respuesta nueva se guarda ahí. */
  TMDB_SNAPSHOT_RECORD: z.enum(["0", "1"]).optional(),
  AUTH_SECRET: z.string().min(16).optional(),
  /**
   * Dónde viven las cuentas: `server` (API + Postgres) o `device` (en el navegador). Sin
   * valor: `server` si hay DATABASE_URL y el build tiene servidor (ver next.config.ts).
   */
  NEXT_PUBLIC_ACCOUNTS_BACKEND: z.enum(["server", "device"]).optional(),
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
