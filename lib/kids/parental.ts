import { useSyncExternalStore } from "react";

import { hashString } from "@/lib/content/mock/random";
import type { Maturity, TitleSummary } from "@/lib/content/types";
import {
  accountScopedKey,
  notifyStoredWrite,
  subscribeScope,
  touchesScoped,
} from "@/lib/profiles/scope";

export const PARENTAL_KEY = "flow-aura:parental";

/** Hasta qué clasificación se ve en Kids: solo infantiles, o también familiares hasta +13. */
export type KidsLimit = "kids" | "+13";

export interface ParentalSettings {
  /** Hash del PIN de 4 dígitos (nunca el PIN). `null`: sin PIN, se pide una cuenta. */
  pinHash: string | null;
  limit: KidsLimit;
}

export const DEFAULT_PARENTAL: ParentalSettings = { pinHash: null, limit: "kids" };

const MATURITY_RANK: Record<Maturity, number> = { ATP: 0, "+13": 1, "+16": 2, "+18": 3 };

/** Si un título se ve en Kids con el límite elegido. */
export function allowedInKids(title: Pick<TitleSummary, "isKids" | "maturity">, limit: KidsLimit) {
  if (title.isKids) return true;
  return limit === "+13" && MATURITY_RANK[title.maturity] <= MATURITY_RANK["+13"];
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

function hashPin(pin: string): string {
  return hashString(`pin:${pin}`).toString(36);
}

const listeners = new Set<() => void>();
/** Del dispositivo, o de la cuenta del perfil activo (sincronizado con la cuenta). */
let cache: ParentalSettings | null = null;
let cacheKey: string | null = null;

function read(): ParentalSettings {
  const key = accountScopedKey(PARENTAL_KEY);
  if (cache && cacheKey === key) return cache;
  cacheKey = key;
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(key) ?? "null",
    ) as Partial<ParentalSettings> | null;
    cache = {
      pinHash: typeof parsed?.pinHash === "string" ? parsed.pinHash : null,
      limit: parsed?.limit === "+13" ? "+13" : "kids",
    };
  } catch {
    cache = DEFAULT_PARENTAL;
  }
  return cache;
}

function write(next: ParentalSettings): void {
  cache = next;
  cacheKey = accountScopedKey(PARENTAL_KEY);
  try {
    window.localStorage.setItem(cacheKey, JSON.stringify(next));
  } catch {
    // Sin almacenamiento: la configuración dura lo que la pestaña.
  }
  notifyStoredWrite(PARENTAL_KEY);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (!touchesScoped(event, PARENTAL_KEY) && event.key !== accountScopedKey(PARENTAL_KEY)) {
      return;
    }
    cache = null;
    listener();
  };
  const offScope = subscribeScope(() => {
    cache = null;
    listener();
  });
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    offScope();
    window.removeEventListener("storage", onStorage);
  };
}

export function parentalSettings(): ParentalSettings {
  return read();
}

export function setPin(pin: string | null): void {
  if (pin !== null && !isValidPin(pin)) throw new Error("El PIN tiene que ser de 4 dígitos");
  write({ ...read(), pinHash: pin === null ? null : hashPin(pin) });
}

export function verifyPin(pin: string): boolean {
  const { pinHash } = read();
  return pinHash !== null && hashPin(pin) === pinHash;
}

export function setKidsLimit(limit: KidsLimit): void {
  write({ ...read(), limit });
}

/** Solo tests. */
export function resetParentalCache(): void {
  cache = null;
}

export function useParentalSettings(): ParentalSettings {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_PARENTAL);
}

export interface Challenge {
  /** Los dos factores: la pantalla arma la pregunta en su idioma. */
  a: number;
  b: number;
  answer: string;
}

/**
 * Cuenta para adultos (cuando no hay PIN): una multiplicación de dos cifras por una, fácil
 * para un adulto y difícil para quien recién aprende a sumar.
 */
export function parentalChallenge(random: () => number = Math.random): Challenge {
  const a = 12 + Math.floor(random() * 38);
  const b = 3 + Math.floor(random() * 7);
  return { a, b, answer: String(a * b) };
}
