import { useSyncExternalStore } from "react";

import {
  activeProfileRef,
  notifyStoredWrite,
  scopedKey,
  scopeOf,
  subscribeScope,
  touchesScoped,
} from "@/lib/profiles/scope";
import { AURA_XP_KEY } from "@/lib/profiles/xp";

import { demoState, type DemoTitle } from "./demo";
import {
  applyEvent,
  createState,
  grantXp,
  isNotable,
  parseState,
  type EventInput,
  type GameEvent,
  type GamificationState,
  type Outcome,
} from "./engine";

/**
 * Estado de gamificación del perfil activo: vive en `localStorage` con una clave por perfil, se
 * sincroniza entre pestañas y, con una cuenta en el servidor, con la cuenta (gana el estado con
 * más progreso, ver `pickRicher` en el motor). No se guarda hasta el primer evento: abrir la app en otro
 * dispositivo no pisa nada.
 */
export const GAMIFICATION_KEY = "flow-aura:gamification";
export const GAMIFICATION_PREFS_KEY = "flow-aura:gamification-prefs";

export interface GamificationPrefs {
  /** Sumar XP, logros y misiones (apagarlo pausa todo y oculta los avisos). */
  enabled: boolean;
  /** Avisos al subir de nivel, desbloquear un logro o cumplir una misión. */
  toasts: boolean;
}

export const DEFAULT_GAMIFICATION_PREFS: GamificationPrefs = { enabled: true, toasts: true };

const listeners = new Set<() => void>();
const outcomeListeners = new Set<(outcome: Outcome) => void>();
const pendingOutcomes: Outcome[] = [];
const PENDING_MAX = 6;
let cache: GamificationState | null = null;
let cacheKey: string | null = null;
/** El estado en caché todavía no se guardó (inicial o demo). */
let cacheIsDraft = false;
let demoTitles: readonly DemoTitle[] = [];
let prefsCache: GamificationPrefs | null = null;
let prefsKey: string | null = null;
/** Para el render del servidor y la hidratación: siempre el mismo objeto. */
const SERVER_STATE: GamificationState = createState("servidor", 0);

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function initialState(now: number): GamificationState {
  const ref = activeProfileRef();
  const seed = scopeOf(ref) ?? "principal";
  if (ref?.kind !== "account") return demoState(seed, now, demoTitles);
  // El XP de Aura Flow de antes del motor (fase 9) se suma una vez.
  let legacy = 0;
  try {
    const ledger = JSON.parse(storage()?.getItem(scopedKey(AURA_XP_KEY)) ?? "null") as {
      total?: unknown;
    } | null;
    if (ledger && typeof ledger.total === "number") legacy = ledger.total;
  } catch {
    legacy = 0;
  }
  const fresh = createState(seed, now);
  return legacy > 0 ? grantXp(fresh, legacy, now).state : fresh;
}

function read(): GamificationState {
  const key = scopedKey(GAMIFICATION_KEY);
  if (cache && cacheKey === key) return cache;
  const now = Date.now();
  cacheKey = key;
  let stored: GamificationState | null = null;
  try {
    stored = parseState(JSON.parse(storage()?.getItem(key) ?? "null"), now);
  } catch {
    stored = null;
  }
  cacheIsDraft = stored === null;
  cache = stored ?? initialState(now);
  return cache;
}

function write(state: GamificationState): void {
  cache = state;
  cacheKey = scopedKey(GAMIFICATION_KEY);
  cacheIsDraft = false;
  try {
    storage()?.setItem(cacheKey, JSON.stringify(state));
  } catch {
    // Sin lugar: el progreso vive en esta pestaña.
  }
  notifyStoredWrite(GAMIFICATION_KEY);
  listeners.forEach((listener) => listener());
}

/**
 * Títulos para el historial de los perfiles demo (los pasa el shell desde el catálogo). Si el
 * estado demo todavía no se guardó, se rehace con ellos.
 */
export function registerDemoTitles(titles: readonly DemoTitle[]): void {
  if (titles.length === 0 || demoTitles.length > 0) return;
  demoTitles = titles;
  if (cache && cacheIsDraft) {
    cache = null;
    listeners.forEach((listener) => listener());
  }
}

/* ── Preferencias ─────────────────────────────────────────────────────────────────────── */

function readPrefs(): GamificationPrefs {
  const key = scopedKey(GAMIFICATION_PREFS_KEY);
  if (prefsCache && prefsKey === key) return prefsCache;
  prefsKey = key;
  try {
    const raw = JSON.parse(storage()?.getItem(key) ?? "null") as Partial<GamificationPrefs> | null;
    prefsCache = {
      enabled: raw?.enabled !== false,
      toasts: raw?.toasts !== false,
    };
  } catch {
    prefsCache = DEFAULT_GAMIFICATION_PREFS;
  }
  return prefsCache;
}

export function gamificationPrefs(): GamificationPrefs {
  return typeof window === "undefined" ? DEFAULT_GAMIFICATION_PREFS : readPrefs();
}

export function setGamificationPrefs(patch: Partial<GamificationPrefs>): void {
  const next = { ...readPrefs(), ...patch };
  prefsCache = next;
  prefsKey = scopedKey(GAMIFICATION_PREFS_KEY);
  try {
    storage()?.setItem(prefsKey, JSON.stringify(next));
  } catch {
    // Sin lugar: vale para esta pestaña.
  }
  listeners.forEach((listener) => listener());
}

/* ── Eventos ──────────────────────────────────────────────────────────────────────────── */

let sequence = 0;

/**
 * Registra un evento del perfil activo. Devuelve lo que pasó (o `null` si la gamificación está
 * pausada). Conviene pasar un `id` estable cuando el mismo hecho puede informarse dos veces.
 */
export function track(input: EventInput): Outcome | null {
  if (typeof window === "undefined" || !readPrefs().enabled) return null;
  const at = input.at ?? Date.now();
  sequence += 1;
  const event = {
    ...input,
    at,
    id: input.id ?? `${input.type}:${at}:${sequence}:${Math.random().toString(36).slice(2, 8)}`,
  } as GameEvent;
  const { state, outcome } = applyEvent(read(), event, Date.now());
  if (!outcome.accepted) return outcome;
  write(state);
  if (isNotable(outcome) && readPrefs().toasts) {
    if (outcomeListeners.size > 0) outcomeListeners.forEach((listener) => listener(outcome));
    else pendingOutcomes.push(outcome);
    if (pendingOutcomes.length > PENDING_MAX) pendingOutcomes.shift();
  }
  return outcome;
}

/**
 * Avisos (subir de nivel, logros, misiones, cartas). Lo que pasó sin nadie escuchando (en el
 * player, que no muestra avisos) llega al suscribirse.
 */
export function onOutcome(listener: (outcome: Outcome) => void): () => void {
  outcomeListeners.add(listener);
  for (const outcome of pendingOutcomes.splice(0)) listener(outcome);
  return () => {
    outcomeListeners.delete(listener);
  };
}

/* ── Lectura ──────────────────────────────────────────────────────────────────────────── */

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (touchesScoped(event, GAMIFICATION_KEY)) cache = null;
    else if (touchesScoped(event, GAMIFICATION_PREFS_KEY)) prefsCache = null;
    else return;
    listener();
  };
  const offScope = subscribeScope(() => {
    cache = null;
    prefsCache = null;
    listener();
  });
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    offScope();
    window.removeEventListener("storage", onStorage);
  };
}

export function gamificationState(): GamificationState {
  return typeof window === "undefined" ? SERVER_STATE : read();
}

export function useGamification(): GamificationState {
  return useSyncExternalStore(subscribe, read, () => SERVER_STATE);
}

export function useGamificationPrefs(): GamificationPrefs {
  return useSyncExternalStore(subscribe, readPrefs, () => DEFAULT_GAMIFICATION_PREFS);
}

/** Estado guardado de otro alcance (el ranking de la casa lee los perfiles del dispositivo). */
export function storedStateOf(scope: string | null, now: number): GamificationState | null {
  const key = scope ? `${GAMIFICATION_KEY}@${scope}` : GAMIFICATION_KEY;
  try {
    return parseState(JSON.parse(storage()?.getItem(key) ?? "null"), now);
  } catch {
    return null;
  }
}

/** Solo tests. */
export function resetGamificationCache(): void {
  cache = null;
  cacheKey = null;
  cacheIsDraft = false;
  prefsCache = null;
  prefsKey = null;
  demoTitles = [];
  pendingOutcomes.length = 0;
}
