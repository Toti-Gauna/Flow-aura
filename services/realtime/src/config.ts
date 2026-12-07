import { z } from "zod";

import { REALTIME_DEFAULT_PORT } from "../../../lib/games/aura-flow/constants";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(0).max(65535).default(REALTIME_DEFAULT_PORT),
  /** Orígenes permitidos separados por coma. Obligatorio en producción. */
  ALLOWED_ORIGINS: z.string().optional(),
  ROOM_IDLE_MINUTES: z.coerce.number().int().min(1).default(240),
});

export interface RealtimeConfig {
  host: string;
  port: number;
  production: boolean;
  allowedOrigins: string[];
  roomIdleMs: number;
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
  return {
    host: parsed.HOST,
    port: parsed.PORT,
    production,
    allowedOrigins,
    roomIdleMs: parsed.ROOM_IDLE_MINUTES * 60_000,
  };
}
