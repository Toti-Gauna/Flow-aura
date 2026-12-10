import { z } from "zod";

import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

import { AVATAR_IDS, PALETTE_IDS } from "./avatars";

/** Hasta 6 perfiles por cuenta. */
export const MAX_PROFILES = 6;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const PROFILE_NAME_MAX = 20;
export const ACCOUNT_NAME_MAX = 40;

/**
 * Los esquemas guardan una clave por error (sirven igual en el servidor); la pantalla la
 * traduce con `fieldErrors`.
 */
const VALIDATION_MESSAGES = {
  es: {
    "email-invalid": "Ingresá un email válido.",
    "password-short": `La contraseña necesita al menos ${PASSWORD_MIN} caracteres.`,
    "password-long": `La contraseña puede tener hasta ${PASSWORD_MAX} caracteres.`,
    "pin-digits": "El PIN tiene 4 dígitos.",
    "name-missing": "¿Cómo te llamás?",
    "account-name-long": `Hasta ${ACCOUNT_NAME_MAX} caracteres.`,
    "password-missing": "Ingresá tu contraseña.",
    "profile-name-missing": "Ponele un nombre al perfil.",
    "profile-name-long": `Hasta ${PROFILE_NAME_MAX} caracteres.`,
  },
  en: {
    "email-invalid": "Enter a valid email.",
    "password-short": `Your password needs at least ${PASSWORD_MIN} characters.`,
    "password-long": `Your password can have up to ${PASSWORD_MAX} characters.`,
    "pin-digits": "The PIN has 4 digits.",
    "name-missing": "What's your name?",
    "account-name-long": `Up to ${ACCOUNT_NAME_MAX} characters.`,
    "password-missing": "Enter your password.",
    "profile-name-missing": "Give the profile a name.",
    "profile-name-long": `Up to ${PROFILE_NAME_MAX} characters.`,
  },
} as const satisfies Record<Locale, Record<string, string>>;

type ValidationKey = keyof (typeof VALIDATION_MESSAGES)["es"];

const message = (key: ValidationKey) => ({ error: key });

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email(message("email-invalid")));

const password = z
  .string()
  .min(PASSWORD_MIN, message("password-short"))
  .max(PASSWORD_MAX, message("password-long"));

export const pinSchema = z.string().regex(/^\d{4}$/, message("pin-digits"));

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, message("name-missing"))
    .max(ACCOUNT_NAME_MAX, message("account-name-long")),
  email,
  password,
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, message("password-missing")).max(PASSWORD_MAX),
});

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, message("profile-name-missing"))
    .max(PROFILE_NAME_MAX, message("profile-name-long")),
  avatar: z.enum(AVATAR_IDS),
  palette: z.enum(PALETTE_IDS),
  kids: z.boolean(),
  pin: pinSchema.nullable().optional(),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

/** Primer mensaje de error por campo, en el idioma de la pantalla, debajo de cada uno. */
export function fieldErrors(
  error: z.ZodError,
  locale: Locale = DEFAULT_LOCALE,
): Record<string, string> {
  const messages: Record<string, string> = VALIDATION_MESSAGES[locale];
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= messages[issue.message] ?? issue.message;
  }
  return errors;
}

/** Claves que se sincronizan y el tamaño máximo de cada valor (JSON). */
export const SYNC_VALUE_MAX = 256 * 1024;
export const syncKeySchema = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
export const syncScopeSchema = z.union([z.literal("account"), z.string().min(1).max(40)]);
