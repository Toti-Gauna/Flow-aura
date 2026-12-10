import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

import type { AvatarId, PaletteId } from "./avatars";

/** Dónde viven las cuentas: en este navegador (demo sin servidor) o en la base (Postgres). */
export type AccountsBackendKind = "device" | "server";

export interface Account {
  id: string;
  email: string;
  name: string;
  /** ISO 8601 */
  createdAt: string;
}

/** Perfil de una cuenta, como lo ve el cliente (sin el hash del PIN). */
export interface AccountProfile {
  id: string;
  name: string;
  avatar: AvatarId;
  palette: PaletteId;
  kids: boolean;
  /** Tiene PIN: hay que ingresarlo para elegirlo. */
  locked: boolean;
  /** XP total de gamificación (lo que el servidor tiene sincronizado; el ranking de la casa). */
  xp?: number;
}

/** Lo que sabe el cliente de la sesión actual. */
export interface AccountSnapshot {
  account: Account;
  profiles: AccountProfile[];
}

export type DevicePlatform = "tv" | "desktop" | "mobile";

export interface LinkedDevice {
  id: string;
  name: string;
  platform: DevicePlatform;
  /** ISO 8601 */
  approvedAt: string;
  lastSeenAt: string | null;
  /** Es el dispositivo desde el que se mira la lista. */
  current: boolean;
}

/** Lo que muestra la TV mientras espera la activación. */
export interface ActivationTicket {
  /** Normalizado, sin guion. */
  userCode: string;
  /** Secreto de la TV para consultar el estado (nunca se muestra). */
  deviceCode: string;
  /** ISO 8601 */
  expiresAt: string;
  /** Segundos entre consultas. */
  interval: number;
}

export type ActivationPoll =
  | { status: "pending" }
  | { status: "slow_down" }
  | { status: "expired" }
  | { status: "denied" }
  | { status: "approved"; snapshot: AccountSnapshot };

/** Lo que ve el celular antes de aprobar. */
export interface ActivationRequest {
  userCode: string;
  deviceName: string;
  platform: DevicePlatform;
  expiresAt: string;
}

export interface ProfileInput {
  name: string;
  avatar: AvatarId;
  palette: PaletteId;
  kids: boolean;
  /**
   * `undefined`: no cambia. `null`: lo quita. Un string de 4 dígitos: lo pone (o lo cambia).
   */
  pin?: string | null;
}

/** Valor sincronizado de una clave, con la hora de la última escritura (ms). */
export interface SyncedEntry {
  value: unknown;
  updatedAt: number;
}

export type SyncedEntries = Record<string, SyncedEntry>;

/** Motivos de error que la UI traduce a un mensaje. */
export type AccountErrorCode =
  | "invalid-input"
  | "email-taken"
  | "invalid-credentials"
  | "no-session"
  | "not-found"
  | "profile-limit"
  | "last-profile"
  | "wrong-pin"
  | "rate-limited"
  | "expired-code"
  | "forbidden"
  | "unavailable";

export class AccountError extends Error {
  constructor(
    readonly code: AccountErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "AccountError";
  }
}

export const ACCOUNT_ERROR_MESSAGES: Record<Locale, Record<AccountErrorCode, string>> = {
  es: {
    "invalid-input": "Revisá los datos e intentá de nuevo.",
    "email-taken": "Ya hay una cuenta con ese email. Probá ingresar.",
    "invalid-credentials": "El email o la contraseña no coinciden.",
    "no-session": "Tu sesión terminó. Ingresá de nuevo.",
    "not-found": "No lo encontramos. Puede que ya no exista.",
    "profile-limit": "Llegaste al máximo de 6 perfiles.",
    "last-profile": "La cuenta necesita al menos un perfil.",
    "wrong-pin": "PIN incorrecto.",
    "rate-limited": "Demasiados intentos. Esperá un rato y probá de nuevo.",
    "expired-code": "El código venció o no existe. Pedí uno nuevo en la TV.",
    forbidden: "Pedido rechazado.",
    unavailable: "No pudimos conectarnos. Probá de nuevo en un momento.",
  },
  en: {
    "invalid-input": "Check the details and try again.",
    "email-taken": "There's already an account with that email. Try signing in.",
    "invalid-credentials": "The email or password doesn't match.",
    "no-session": "Your session ended. Sign in again.",
    "not-found": "We couldn't find it. It may no longer exist.",
    "profile-limit": "You've reached the limit of 6 profiles.",
    "last-profile": "The account needs at least one profile.",
    "wrong-pin": "Wrong PIN.",
    "rate-limited": "Too many attempts. Wait a while and try again.",
    "expired-code": "The code expired or doesn't exist. Get a new one on the TV.",
    forbidden: "Request denied.",
    unavailable: "We couldn't connect. Try again in a moment.",
  },
};

/**
 * Mensaje para la pantalla. Un error con texto propio (del servidor, en español) se muestra
 * tal cual en español; en inglés se usa el genérico de su código.
 */
export function accountErrorMessage(error: unknown, locale: Locale = DEFAULT_LOCALE): string {
  const messages = ACCOUNT_ERROR_MESSAGES[locale];
  if (!(error instanceof AccountError)) return messages.unavailable;
  if (error.message !== error.code && locale === DEFAULT_LOCALE) return error.message;
  return messages[error.code];
}
