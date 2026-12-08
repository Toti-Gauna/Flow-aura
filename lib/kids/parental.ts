import { useSyncExternalStore } from "react";

import { hashString } from "@/lib/content/mock/random";
import type { Maturity, TitleSummary } from "@/lib/content/types";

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
let cache: ParentalSettings | null = null;

function read(): ParentalSettings {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(PARENTAL_KEY) ?? "null",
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
  try {
    window.localStorage.setItem(PARENTAL_KEY, JSON.stringify(next));
  } catch {
    // Sin almacenamiento: la configuración dura lo que la pestaña.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== PARENTAL_KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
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
  question: string;
  answer: string;
}

/**
 * Cuenta para adultos (cuando no hay PIN): una multiplicación de dos cifras por una, fácil
 * para un adulto y difícil para quien recién aprende a sumar.
 */
export function parentalChallenge(random: () => number = Math.random): Challenge {
  const a = 12 + Math.floor(random() * 38);
  const b = 3 + Math.floor(random() * 7);
  return { question: `¿Cuánto es ${a} × ${b}?`, answer: String(a * b) };
}
