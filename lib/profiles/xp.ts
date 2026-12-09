import { useSyncExternalStore } from "react";

import { DAILY_XP_CAP, capDaily } from "@/lib/games/aura-flow/meta/xp";

import { notifyStoredWrite, scopedKey, subscribeScope, touchesScoped } from "./scope";

export { levelFor, XP_PER_LEVEL } from "./levels";

/**
 * XP de Aura Flow acreditado al perfil activo de una cuenta. Respeta el tope diario y no
 * acredita dos veces la misma partida. Se sincroniza con la cuenta como el resto de los datos
 * del perfil; el motor de gamificación del servidor (fase 10) lo va a validar contra el
 * resultado que informa el servicio realtime.
 */
export const AURA_XP_KEY = "flow-aura:aura-xp";

const DAYS_KEPT = 14;
const GAMES_KEPT = 50;

export interface XpLedger {
  total: number;
  /** XP por día (`AAAA-MM-DD`, hora local), los últimos 14. */
  days: Readonly<Record<string, number>>;
  /** XP acreditado por partida (las últimas 50): una partida no se acredita dos veces. */
  games: Readonly<Record<string, number>>;
}

const EMPTY: XpLedger = Object.freeze({ total: 0, days: {}, games: {} });
const listeners = new Set<() => void>();
let cache: XpLedger | null = null;
let cacheKey: string | null = null;

export function dayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parse(raw: string | null): XpLedger {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<XpLedger> | null;
    if (!value || typeof value.total !== "number") return EMPTY;
    return {
      total: Math.max(0, Math.floor(value.total)),
      days: value.days && typeof value.days === "object" ? value.days : {},
      games:
        value.games && typeof value.games === "object" && !Array.isArray(value.games)
          ? value.games
          : {},
    };
  } catch {
    return EMPTY;
  }
}

function read(): XpLedger {
  const key = scopedKey(AURA_XP_KEY);
  if (cache && cacheKey === key) return cache;
  cacheKey = key;
  try {
    cache = parse(window.localStorage.getItem(key));
  } catch {
    cache = EMPTY;
  }
  return cache;
}

/** Suma XP de una partida y devuelve cuánto se acreditó (0 si ya estaba o se llegó al tope). */
export function creditXp(gameKey: string, xp: number, now: Date = new Date()): number {
  const ledger = read();
  if (xp <= 0 || gameKey in ledger.games) return 0;
  const today = dayKey(now);
  const credited = capDaily(Math.floor(xp), ledger.days[today] ?? 0);
  const days = Object.fromEntries(
    Object.entries({ ...ledger.days, [today]: (ledger.days[today] ?? 0) + credited })
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .slice(0, DAYS_KEPT),
  );
  cache = {
    total: ledger.total + credited,
    days,
    games: Object.fromEntries(
      [...Object.entries(ledger.games), [gameKey, credited] as const].slice(-GAMES_KEPT),
    ),
  };
  cacheKey = scopedKey(AURA_XP_KEY);
  try {
    window.localStorage.setItem(cacheKey, JSON.stringify(cache));
  } catch {
    // Sin almacenamiento: el XP vive en esta pestaña.
  }
  notifyStoredWrite(AURA_XP_KEY);
  listeners.forEach((listener) => listener());
  return credited;
}

/** Cuánto XP queda hoy antes del tope. */
export function remainingToday(ledger: XpLedger, now: Date = new Date()): number {
  return Math.max(0, DAILY_XP_CAP - (ledger.days[dayKey(now)] ?? 0));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (!touchesScoped(event, AURA_XP_KEY)) return;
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

export function useProfileXp(): XpLedger {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Solo tests. */
export function resetXpCache(): void {
  cache = null;
  cacheKey = null;
}
