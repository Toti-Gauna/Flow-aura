import { z } from "zod";

import { AVATAR_IDS, PALETTE_IDS } from "./avatars";

/** Hasta 6 perfiles por cuenta. */
export const MAX_PROFILES = 6;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const PROFILE_NAME_MAX = 20;
export const ACCOUNT_NAME_MAX = 40;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ error: "Ingresá un email válido." }));

const password = z
  .string()
  .min(PASSWORD_MIN, { error: `La contraseña necesita al menos ${PASSWORD_MIN} caracteres.` })
  .max(PASSWORD_MAX, { error: `La contraseña puede tener hasta ${PASSWORD_MAX} caracteres.` });

export const pinSchema = z.string().regex(/^\d{4}$/, { error: "El PIN tiene 4 dígitos." });

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "¿Cómo te llamás?" })
    .max(ACCOUNT_NAME_MAX, { error: `Hasta ${ACCOUNT_NAME_MAX} caracteres.` }),
  email,
  password,
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, { error: "Ingresá tu contraseña." }).max(PASSWORD_MAX),
});

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Ponele un nombre al perfil." })
    .max(PROFILE_NAME_MAX, { error: `Hasta ${PROFILE_NAME_MAX} caracteres.` }),
  avatar: z.enum(AVATAR_IDS),
  palette: z.enum(PALETTE_IDS),
  kids: z.boolean(),
  pin: pinSchema.nullable().optional(),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

/** Primer mensaje de error por campo, para mostrarlo debajo de cada uno. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return errors;
}

/** Claves que se sincronizan y el tamaño máximo de cada valor (JSON). */
export const SYNC_VALUE_MAX = 256 * 1024;
export const syncKeySchema = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
export const syncScopeSchema = z.union([z.literal("account"), z.string().min(1).max(40)]);
