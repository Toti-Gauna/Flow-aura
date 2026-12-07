import { z } from "zod";

import { REALTIME_DEFAULT_PORT } from "../../../lib/games/aura-flow/constants";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(0).max(65535).default(REALTIME_DEFAULT_PORT),
  /** Orígenes permitidos separados por coma. Obligatorio en producción. */
  ALLOWED_ORIGINS: z.string().optional(),
  ROOM_IDLE_MINUTES: z.coerce.number().int().min(1).default(240),
  /** Secreto para firmar los tokens de reconexión. Obligatorio en producción. */
  TOKEN_SECRET: z.string().min(32).optional(),
  /** "true" detrás de un proxy de confianza (Fly.io) para leer la IP real del cliente. */
  TRUST_PROXY: z.enum(["true", "false"]).default("false"),
});

export interface RealtimeConfig {
  host: string;
  port: number;
  production: boolean;
  allowedOrigins: string[];
  roomIdleMs: number;
  tokenSecret: string | null;
  trustProxy: boolean;
}

export function loadConfig(env: Record<string, string | undefined> = process.env): RealtimeConfig {
  const parsed = schema.parse(Object.fromEntries(Object.entries(env).filter(([, v]) => v !== "")));
  const production = parsed.NODE_ENV === "production";
  const allowedOrigins = (parsed.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (production && allowedOrigins.length === 0) {
    throw new Error("ALLOWED_ORIGINS es obligatorio en producción");
  }
  if (production && !parsed.TOKEN_SECRET) {
    throw new Error("TOKEN_SECRET (32+ caracteres) es obligatorio en producción");
  }
  return {
    host: parsed.HOST,
    port: parsed.PORT,
    production,
    allowedOrigins,
    roomIdleMs: parsed.ROOM_IDLE_MINUTES * 60_000,
    tokenSecret: parsed.TOKEN_SECRET ?? null,
    trustProxy: parsed.TRUST_PROXY === "true",
  };
}
