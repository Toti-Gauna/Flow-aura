import { useSyncExternalStore } from "react";

import { notifyStoredWrite, scopedKey, subscribeScope, touchesScoped } from "@/lib/profiles/scope";

import { DEFAULT_SPEED, normalizeSpeed } from "./playback";

/**
 * Preferencias del player de cada perfil, en `localStorage`: cómo se ven los subtítulos
 * (`flow-aura:subtitles`) y con qué audio, subtítulos y velocidad arranca cada título
 * (`flow-aura:playback`). Valen para todos los títulos y se sincronizan entre pestañas.
 */
export const SUBTITLES_KEY = "flow-aura:subtitles";
export const PLAYBACK_PREFS_KEY = "flow-aura:playback";

export const SUBTITLE_SIZES = ["s", "m", "l"] as const;
export const SUBTITLE_BACKGROUNDS = ["none", "semi", "solid"] as const;

export type SubtitleSize = (typeof SUBTITLE_SIZES)[number];
export type SubtitleBackground = (typeof SUBTITLE_BACKGROUNDS)[number];

export interface SubtitleStyle {
  size: SubtitleSize;
  /** Sin fondo (contorno), caja translúcida o caja opaca. */
  background: SubtitleBackground;
}

export interface PlaybackPrefs {
  /** Idioma de audio elegido (BCP 47); `null` si nunca se eligió (se usa el de la app). */
  audio: string | null;
  /** Idioma de los subtítulos; `null`: desactivados. */
  text: string | null;
  speed: number;
}

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = Object.freeze({
  size: "m",
  background: "semi",
});

export const DEFAULT_PLAYBACK_PREFS: PlaybackPrefs = Object.freeze({
  audio: null,
  text: null,
  speed: DEFAULT_SPEED,
});

const includes = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === "string" && (values as readonly string[]).includes(value);

const language = (value: unknown): string | null =>
  typeof value === "string" && value.length > 0 && value.length <= 35 ? value : null;

/** Lo guardado puede venir de otra versión o estar roto: se queda solo con lo válido. */
export function parseSubtitleStyle(value: unknown): SubtitleStyle {
  if (!value || typeof value !== "object") return DEFAULT_SUBTITLE_STYLE;
  const raw = value as Partial<Record<keyof SubtitleStyle, unknown>>;
  return {
    size: includes(SUBTITLE_SIZES, raw.size) ? raw.size : DEFAULT_SUBTITLE_STYLE.size,
    background: includes(SUBTITLE_BACKGROUNDS, raw.background)
      ? raw.background
      : DEFAULT_SUBTITLE_STYLE.background,
  };
}

export function parsePlaybackPrefs(value: unknown): PlaybackPrefs {
  if (!value || typeof value !== "object") return DEFAULT_PLAYBACK_PREFS;
  const raw = value as Partial<Record<keyof PlaybackPrefs, unknown>>;
  return {
    audio: language(raw.audio),
    text: language(raw.text),
    speed: normalizeSpeed(raw.speed),
  };
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

interface Store<T> {
  get: () => T;
  set: (patch: Partial<T>) => void;
  subscribe: (listener: () => void) => () => void;
  reset: () => void;
}

function createStore<T extends object>(
  base: string,
  fallback: T,
  parse: (value: unknown) => T,
): Store<T> {
  const listeners = new Set<() => void>();
  let cache: T | null = null;
  let cacheKey: string | null = null;

  const get = (): T => {
    if (typeof window === "undefined") return fallback;
    const key = scopedKey(base);
    if (cache && cacheKey === key) return cache;
    cacheKey = key;
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(storage()?.getItem(key) ?? "null");
    } catch {
      parsed = null;
    }
    cache = parsed === null ? fallback : parse(parsed);
    return cache;
  };

  const set = (patch: Partial<T>) => {
    const next = parse({ ...get(), ...patch });
    cache = next;
    cacheKey = scopedKey(base);
    try {
      storage()?.setItem(cacheKey, JSON.stringify(next));
    } catch {
      // Sin espacio o sin almacenamiento: la preferencia vale solo para esta pestaña.
    }
    notifyStoredWrite(base);
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (!touchesScoped(event, base)) return;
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
  };

  return {
    get,
    set,
    subscribe,
    reset: () => {
      cache = null;
    },
  };
}

const subtitleStore = createStore(SUBTITLES_KEY, DEFAULT_SUBTITLE_STYLE, parseSubtitleStyle);
const playbackStore = createStore(PLAYBACK_PREFS_KEY, DEFAULT_PLAYBACK_PREFS, parsePlaybackPrefs);

export const getSubtitleStyle = subtitleStore.get;
export const setSubtitleStyle = subtitleStore.set;
export const getPlaybackPrefs = playbackStore.get;
export const setPlaybackPrefs = playbackStore.set;

const serverSubtitleStyle = () => DEFAULT_SUBTITLE_STYLE;
const serverPlaybackPrefs = () => DEFAULT_PLAYBACK_PREFS;

/** Apariencia de los subtítulos del perfil (en el servidor, la de fábrica). */
export function useSubtitleStyle(): SubtitleStyle {
  return useSyncExternalStore(subtitleStore.subscribe, subtitleStore.get, serverSubtitleStyle);
}

/** Audio, subtítulos y velocidad preferidos del perfil. */
export function usePlaybackPrefs(): PlaybackPrefs {
  return useSyncExternalStore(playbackStore.subscribe, playbackStore.get, serverPlaybackPrefs);
}

/** Solo para tests: olvida lo leído del almacenamiento. */
export function resetPreferencesCache(): void {
  subtitleStore.reset();
  playbackStore.reset();
}
