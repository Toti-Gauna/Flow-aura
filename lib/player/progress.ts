import { useSyncExternalStore } from "react";

import type { TitleSummary } from "@/lib/content/types";
import { watchProgress, type ContinueWatching, type WatchEpisode } from "@/lib/library/types";
import { notifyStoredWrite, scopedKey, subscribeScope, touchesScoped } from "@/lib/profiles/scope";

import { watchHref } from "./playback";

/**
 * Progreso de reproducción de cada perfil: un registro por título con el último episodio
 * visto. Alimenta "Reanudar", el avance de los episodios y "Seguir viendo". Vive en
 * `localStorage` con una clave por perfil, se sincroniza entre pestañas y, con una cuenta en
 * el servidor, con la cuenta.
 */
export const PROGRESS_KEY = "flow-aura:progress";

/** Cuántos títulos se recuerdan (los más viejos se descartan). */
export const PROGRESS_MAX = 40;

/** Por debajo de esto no vale la pena reanudar (segundos). */
const MIN_RESUME = 15;
/** A partir de esta fracción (o en los últimos 30 s) el video cuenta como terminado. */
const FINISHED_FRACTION = 0.95;
const FINISHED_TAIL = 30;

export interface WatchRecord {
  slug: string;
  title: TitleSummary;
  /** Episodio en curso (series); `null` en películas. */
  episode: WatchEpisode | null;
  /** Segundos. */
  position: number;
  /** Segundos. */
  duration: number;
  /** ms (Date.now) */
  updatedAt: number;
}

type ProgressMap = Readonly<Record<string, WatchRecord>>;

const EMPTY: ProgressMap = Object.freeze({});
const listeners = new Set<() => void>();
let cache: ProgressMap | null = null;
let cacheKey: string | null = null;

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is WatchRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<WatchRecord>;
  return (
    typeof record.slug === "string" &&
    typeof record.position === "number" &&
    typeof record.duration === "number" &&
    typeof record.updatedAt === "number" &&
    typeof record.title === "object" &&
    record.title !== null
  );
}

function read(): ProgressMap {
  const key = scopedKey(PROGRESS_KEY);
  if (cache && cacheKey === key) return cache;
  cacheKey = key;
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(storage()?.getItem(key) ?? "null");
  } catch {
    parsed = null;
  }
  const entries =
    parsed && typeof parsed === "object"
      ? Object.values(parsed as Record<string, unknown>).filter(isRecord)
      : [];
  cache = entries.length > 0 ? Object.fromEntries(entries.map((r) => [r.slug, r])) : EMPTY;
  return cache;
}

function write(next: ProgressMap): void {
  cache = next;
  cacheKey = scopedKey(PROGRESS_KEY);
  try {
    storage()?.setItem(cacheKey, JSON.stringify(next));
  } catch {
    // Sin espacio o sin almacenamiento: el progreso vive solo en esta pestaña.
  }
  notifyStoredWrite(PROGRESS_KEY);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (!touchesScoped(event, PROGRESS_KEY)) return;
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

/** ¿Ya terminó? (los créditos no cuentan). */
export function isFinished(position: number, duration: number): boolean {
  if (duration <= 0) return false;
  return position >= duration * FINISHED_FRACTION || duration - position <= FINISHED_TAIL;
}

/** Dónde retomar: el inicio si casi no se vio o si ya terminó. */
export function resumePosition(record: Pick<WatchRecord, "position" | "duration"> | null): number {
  if (!record || record.position < MIN_RESUME || isFinished(record.position, record.duration)) {
    return 0;
  }
  return record.position;
}

/** Guarda el avance de un título (y descarta los más viejos si hay demasiados). */
export function saveProgress(record: WatchRecord): void {
  if (!Number.isFinite(record.position) || !Number.isFinite(record.duration)) return;
  if (record.duration <= 0) return;
  const next = { ...read(), [record.slug]: record };
  const kept = Object.values(next)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, PROGRESS_MAX);
  write(Object.fromEntries(kept.map((item) => [item.slug, item])));
}

export function clearProgress(slug: string): void {
  const current = read();
  if (!(slug in current)) return;
  const next: Record<string, WatchRecord> = { ...current };
  delete next[slug];
  write(next);
}

export function getProgress(slug: string): WatchRecord | null {
  return read()[slug] ?? null;
}

/** Solo para tests: olvida lo leído del almacenamiento. */
export function resetProgressCache(): void {
  cache = null;
}

const getServerSnapshot = () => EMPTY;

/** Todo el progreso guardado (en el servidor, vacío). */
export function useProgressMap(): ProgressMap {
  return useSyncExternalStore(subscribe, read, getServerSnapshot);
}

export function useProgress(slug: string): WatchRecord | null {
  return useProgressMap()[slug] ?? null;
}

/** Un registro en el formato de "Seguir viendo" (minutos). */
export function recordEntry(record: WatchRecord): ContinueWatching {
  return {
    title: record.title,
    episode: record.episode,
    durationMinutes: record.duration / 60,
    positionMinutes: record.position / 60,
  };
}

/** Títulos a medio ver, del más reciente al más viejo, en el formato de "Seguir viendo". */
export function continueWatching(map: ProgressMap): ContinueWatching[] {
  return Object.values(map)
    .filter((record) => !isFinished(record.position, record.duration) && record.position >= 5)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map(recordEntry);
}

export interface PlayTarget {
  href: string;
  /** Hay algo a medio ver: el botón dice "Reanudar". */
  resume: boolean;
  /** Episodio que se va a ver, si se sabe (series). */
  episode: WatchEpisode | null;
  /** Avance 0–1 de lo que se reanuda. */
  progress: number;
}

/**
 * Adónde lleva "Reproducir": lo guardado en el dispositivo manda; si no hay nada, la
 * actividad del perfil demo (con su avance en la URL); si no, el principio. Si lo guardado
 * ya terminó, el player elige solo (el episodio siguiente, o la película desde el inicio).
 */
export function playTarget(
  slug: string,
  local: WatchRecord | null,
  demo: Pick<ContinueWatching, "episode" | "durationMinutes" | "positionMinutes"> | null,
): PlayTarget {
  if (local && !isFinished(local.position, local.duration)) {
    return {
      href: watchHref(slug, local.episode),
      resume: local.position >= 5,
      episode: local.episode,
      progress: local.duration > 0 ? local.position / local.duration : 0,
    };
  }
  if (!local && demo) {
    const progress = watchProgress(demo);
    return {
      href: watchHref(slug, demo.episode, progress),
      resume: true,
      episode: demo.episode,
      progress,
    };
  }
  return { href: watchHref(slug), resume: false, episode: null, progress: 0 };
}

/**
 * "Seguir viendo" con lo que se vio en este dispositivo primero y, detrás, la actividad del
 * perfil demo que no esté repetida.
 */
export function mergeContinueWatching(
  local: readonly ContinueWatching[],
  demo: readonly ContinueWatching[],
): ContinueWatching[] {
  const seen = new Set(local.map((entry) => entry.title.slug));
  return [...local, ...demo.filter((entry) => !seen.has(entry.title.slug))];
}
