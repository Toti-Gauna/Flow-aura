import { useSyncExternalStore } from "react";

import { clearBiometrics, loadBiometrics, resetBiometricAttempts } from "@/lib/biometrics/store";
import { activeProfileRef, setActiveProfileRef } from "@/lib/profiles/scope";

import type { AccountsBackend } from "./backend";
import { ACCOUNTS_DB_KEY, createDeviceBackend, SESSION_KEY } from "./device-backend";
import { createServerBackend } from "./server-backend";
import {
  AccountError,
  type AccountProfile,
  type AccountSnapshot,
  type AccountsBackendKind,
  type ProfileInput,
} from "./types";
import type { SignInInput, SignUpInput } from "./validation";

/**
 * Sesión de la cuenta en el cliente. La última sesión conocida se guarda en
 * `flow-aura:account` (sin secretos) para pintar los perfiles al instante, también sin red, y
 * se revalida contra el backend al montar.
 *
 * El backend se elige en el build (`NEXT_PUBLIC_ACCOUNTS_BACKEND`, ver next.config.ts):
 * `server` con base de datos, `device` en el sitio estático y en desarrollo sin base.
 */
export const ACCOUNT_CACHE_KEY = "flow-aura:account";

export const ACCOUNTS_BACKEND: AccountsBackendKind =
  process.env.NEXT_PUBLIC_ACCOUNTS_BACKEND === "server" ? "server" : "device";

export interface AccountState {
  /** `loading`: todavía no se confirmó con el backend (puede haber una sesión cacheada). */
  status: "loading" | "ready";
  snapshot: AccountSnapshot | null;
}

const SERVER_STATE: AccountState = Object.freeze({ status: "loading", snapshot: null });

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** `localStorage`, o memoria si no se puede usar (modo privado estricto). */
function safeStorage() {
  const memory = new Map<string, string>();
  return {
    getItem: (key: string) => {
      try {
        return browserStorage()?.getItem(key) ?? memory.get(key) ?? null;
      } catch {
        return memory.get(key) ?? null;
      }
    },
    setItem: (key: string, value: string) => {
      try {
        const area = browserStorage();
        if (!area) throw new Error("sin almacenamiento");
        area.setItem(key, value);
      } catch {
        memory.set(key, value);
      }
    },
    removeItem: (key: string) => {
      memory.delete(key);
      try {
        browserStorage()?.removeItem(key);
      } catch {
        // Nada que borrar.
      }
    },
  };
}

let backend: AccountsBackend | null = null;

export function accountsBackend(): AccountsBackend {
  backend ??=
    ACCOUNTS_BACKEND === "server"
      ? createServerBackend(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/account`)
      : createDeviceBackend({ storage: safeStorage() });
  return backend;
}

/** Solo tests: otro backend (y olvida el estado). */
export function setAccountsBackend(next: AccountsBackend | null): void {
  backend = next;
  state = null;
  refreshing = null;
}

const listeners = new Set<() => void>();
let state: AccountState | null = null;
let refreshing: Promise<void> | null = null;

function readCache(): AccountSnapshot | null {
  try {
    const parsed = JSON.parse(
      browserStorage()?.getItem(ACCOUNT_CACHE_KEY) ?? "null",
    ) as AccountSnapshot | null;
    return parsed?.account && Array.isArray(parsed.profiles) ? parsed : null;
  } catch {
    return null;
  }
}

function read(): AccountState {
  state ??= { status: "loading", snapshot: readCache() };
  return state;
}

function notify(): void {
  listeners.forEach((listener) => listener());
}

/** Si el perfil activo era de una cuenta que ya no está (o de un perfil borrado), se suelta. */
function releaseStaleProfile(snapshot: AccountSnapshot | null): void {
  const ref = activeProfileRef();
  if (ref?.kind !== "account") return;
  const valid =
    snapshot?.account.id === ref.accountId &&
    snapshot.profiles.some((profile) => profile.id === ref.id);
  if (!valid) setActiveProfileRef(null);
}

/**
 * El desbloqueo rápido (cara, señas: docs/BIOMETRICS.md) solo existe encima de un PIN. Si un
 * perfil quedó sin PIN (también desde otro dispositivo), lo registrado acá se borra.
 */
function dropBiometricsWithoutPin(snapshot: AccountSnapshot | null): void {
  for (const profile of snapshot?.profiles ?? []) {
    if (profile.locked) continue;
    const { face, signs } = loadBiometrics(profile.id);
    if (face || signs) clearBiometrics(profile.id);
  }
}

function setSnapshot(snapshot: AccountSnapshot | null): AccountSnapshot | null {
  try {
    if (snapshot) browserStorage()?.setItem(ACCOUNT_CACHE_KEY, JSON.stringify(snapshot));
    else browserStorage()?.removeItem(ACCOUNT_CACHE_KEY);
  } catch {
    // Sin almacenamiento: la sesión se revalida en cada visita.
  }
  state = { status: "ready", snapshot };
  releaseStaleProfile(snapshot);
  dropBiometricsWithoutPin(snapshot);
  notify();
  return snapshot;
}

/** Vuelve a preguntar la sesión al backend. Sin red, se queda con la cacheada. */
export function refreshAccount(): Promise<void> {
  refreshing ??= accountsBackend()
    .session()
    .then(
      (snapshot) => void setSnapshot(snapshot),
      (error: unknown) => {
        if (error instanceof AccountError && error.code === "no-session") setSnapshot(null);
        else {
          state = { status: "ready", snapshot: read().snapshot };
          notify();
        }
      },
    )
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (read().status === "loading") void refreshAccount();
  const onStorage = (event: StorageEvent) => {
    if (event.key === ACCOUNT_CACHE_KEY) {
      state = { status: "ready", snapshot: readCache() };
      listener();
    } else if (event.key === SESSION_KEY || event.key === ACCOUNTS_DB_KEY || event.key === null) {
      void refreshAccount();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function accountState(): AccountState {
  return read();
}

export function useAccount(): AccountState {
  return useSyncExternalStore(subscribe, read, () => SERVER_STATE);
}

/** Sin sesión, lanza `no-session` (y actualiza el estado si quedó vieja). */
function onSessionError(error: unknown): never {
  if (error instanceof AccountError && error.code === "no-session") setSnapshot(null);
  throw error;
}

async function withSnapshot(promise: Promise<AccountSnapshot>): Promise<AccountSnapshot> {
  try {
    return setSnapshot(await promise) as AccountSnapshot;
  } catch (error) {
    return onSessionError(error);
  }
}

export function signUp(input: SignUpInput): Promise<AccountSnapshot> {
  return withSnapshot(accountsBackend().signUp(input));
}

export function signIn(input: SignInInput): Promise<AccountSnapshot> {
  return withSnapshot(accountsBackend().signIn(input));
}

/** Datos guardados en este navegador por los perfiles de una cuenta (se borran al salir). */
function forgetAccountData(accountId: string): void {
  const area = browserStorage();
  if (!area) return;
  const doomed: string[] = [];
  for (let i = 0; i < area.length; i += 1) {
    const key = area.key(i);
    if (key?.includes(`@${accountId}`)) doomed.push(key);
  }
  doomed.forEach((key) => area.removeItem(key));
}

export async function signOut(): Promise<void> {
  const accountId = read().snapshot?.account.id;
  await accountsBackend()
    .signOut()
    .catch(() => undefined);
  setSnapshot(null);
  // Con servidor, la copia local de los datos sobra (están en la cuenta). Sin servidor, es la
  // única copia: se queda.
  if (accountId && accountsBackend().kind === "server") forgetAccountData(accountId);
}

export function createProfile(input: ProfileInput): Promise<AccountSnapshot> {
  return withSnapshot(accountsBackend().createProfile(input));
}

export async function updateProfile(id: string, input: ProfileInput): Promise<AccountSnapshot> {
  const snapshot = await withSnapshot(accountsBackend().updateProfile(id, input));
  // Quitar o cambiar el PIN borra la cara y las señas de este dispositivo: quien las registró
  // con el PIN anterior tiene que volver a hacerlo con el nuevo.
  if (input.pin !== undefined) clearBiometrics(id);
  return snapshot;
}

export async function deleteProfile(id: string): Promise<AccountSnapshot> {
  const snapshot = await withSnapshot(accountsBackend().deleteProfile(id));
  clearBiometrics(id);
  return snapshot;
}

export async function unlockProfile(id: string, pin: string): Promise<void> {
  try {
    await accountsBackend().unlockProfile(id, pin);
  } catch (error) {
    onSessionError(error);
  }
  // El PIN correcto reinicia la cuenta de intentos de la cara y las señas.
  resetBiometricAttempts(id);
}

/** La TV quedó activada: ya tiene sesión. */
export function adoptSnapshot(snapshot: AccountSnapshot): void {
  setSnapshot(snapshot);
}

export function accountProfile(
  snapshot: AccountSnapshot | null,
  accountId: string,
  id: string,
): AccountProfile | null {
  if (snapshot?.account.id !== accountId) return null;
  return snapshot.profiles.find((profile) => profile.id === id) ?? null;
}
