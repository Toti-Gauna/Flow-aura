import type { Season } from "@/lib/content/types";
import { formatNumber, plural } from "@/lib/i18n/format";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";
import type { WatchEpisode } from "@/lib/library/types";

/** "4:05", "12:30", "1:02:03". */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** "1 hora 2 minutos 3 segundos", para lectores de pantalla. */
const UNITS = {
  es: {
    hour: { one: "hora", other: "horas" },
    minute: { one: "minuto", other: "minutos" },
    second: { one: "segundo", other: "segundos" },
  },
  en: {
    hour: { one: "hour", other: "hours" },
    minute: { one: "minute", other: "minutes" },
    second: { one: "second", other: "seconds" },
  },
} as const;

export function spokenClock(totalSeconds: number, locale: Locale = DEFAULT_LOCALE): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const units = UNITS[locale];
  const parts: string[] = [];
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h) parts.push(`${h} ${plural(locale, h, units.hour)}`);
  if (m) parts.push(`${m} ${plural(locale, m, units.minute)}`);
  if (s || parts.length === 0) parts.push(`${s} ${plural(locale, s, units.second)}`);
  return parts.join(" ");
}

export interface EpisodeRef extends WatchEpisode {
  streamUrl: string | null;
  still: string | null;
  synopsis: string;
  durationMinutes: number;
}

/** Episodios en orden de emisión (sin especiales, la temporada 0). */
export function episodeOrder(seasons: readonly Season[]): EpisodeRef[] {
  // Sin toSorted: los navegadores de las TVs (Chromium 94 en Tizen 7) no lo tienen.
  return [...seasons]
    .filter((season) => season.number > 0)
    .sort((a, b) => a.number - b.number)
    .flatMap((season) =>
      [...season.episodes]
        .sort((a, b) => a.number - b.number)
        .map((episode) => ({
          season: season.number,
          number: episode.number,
          name: episode.name,
          streamUrl: episode.streamUrl,
          still: episode.still,
          synopsis: episode.synopsis,
          durationMinutes: episode.durationMinutes,
        })),
    );
}

/** El episodio pedido, o el primero si no existe (o no se pidió ninguno). */
export function findEpisode(
  order: readonly EpisodeRef[],
  season: number | null,
  number: number | null,
): EpisodeRef | null {
  if (season !== null && number !== null) {
    const match = order.find((item) => item.season === season && item.number === number);
    if (match) return match;
  }
  return order[0] ?? null;
}

export function nextEpisode(
  order: readonly EpisodeRef[],
  current: Pick<WatchEpisode, "season" | "number">,
): EpisodeRef | null {
  const index = order.findIndex(
    (item) => item.season === current.season && item.number === current.number,
  );
  return index >= 0 ? (order[index + 1] ?? null) : null;
}

/** Parámetro con el avance (en %) desde el que reanudar algo que no se vio en este equipo. */
export const PROGRESS_PARAM = "avance";

/**
 * URL del player: `/watch/slug`, con temporada y episodio para series y, si hace falta, el
 * avance (0–1) desde el que arrancar cuando el dispositivo no tiene el progreso guardado.
 */
export function watchHref(
  slug: string,
  episode?: Pick<WatchEpisode, "season" | "number"> | null,
  progress?: number,
): string {
  const query = new URLSearchParams();
  if (episode) {
    query.set("t", String(episode.season));
    query.set("e", String(episode.number));
  }
  if (progress !== undefined && progress > 0 && progress < 1) {
    query.set(PROGRESS_PARAM, String(Math.round(progress * 100)));
  }
  const search = query.toString();
  return search ? `/watch/${slug}?${search}` : `/watch/${slug}`;
}

/**
 * Señal en vivo simulada con un video a pedido: el punto donde estaría la emisión si el
 * video se repitiera en loop desde que arrancó el programa (así cambiar de canal cae "en el
 * medio" de lo que se está emitiendo, igual que en la tele).
 */
export function liveOffset(programStart: number, now: number, streamDuration: number): number {
  if (!(streamDuration > 0)) return 0;
  const elapsed = Math.max(0, (now - programStart) / 1000);
  return elapsed % streamDuration;
}

export type PlayerAction =
  | "toggle"
  | "play"
  | "pause"
  | "seek-back"
  | "seek-forward"
  | "volume-up"
  | "volume-down"
  | "mute"
  | "fullscreen"
  | "captions"
  | "speed-up"
  | "speed-down"
  | "back"
  | "channel-up"
  | "channel-down";

/** Atajos del player (teclado y control remoto). Las flechas las resuelve el player. */
const KEYS: Record<string, PlayerAction> = {
  " ": "toggle",
  k: "toggle",
  K: "toggle",
  j: "seek-back",
  J: "seek-back",
  l: "seek-forward",
  L: "seek-forward",
  m: "mute",
  M: "mute",
  f: "fullscreen",
  F: "fullscreen",
  c: "captions",
  C: "captions",
  ">": "speed-up",
  "<": "speed-down",
};

/** Acción de un atajo de teclado, o null. Las teclas del control remoto llegan aparte. */
export function shortcutAction(key: string): PlayerAction | null {
  return KEYS[key] ?? null;
}

/** Velocidades de reproducción que ofrece el player (1 es la normal). */
export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export const DEFAULT_SPEED = 1;

/** La velocidad ofrecida más cercana a un valor cualquiera (lo guardado puede estar roto). */
export function normalizeSpeed(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return DEFAULT_SPEED;
  return SPEEDS.reduce((best, speed) =>
    Math.abs(speed - value) < Math.abs(best - value) ? speed : best,
  );
}

/** Un paso más rápido (`1`) o más lento (`-1`), sin salirse de las velocidades ofrecidas. */
export function stepSpeed(current: number, delta: 1 | -1): number {
  const index = SPEEDS.indexOf(normalizeSpeed(current) as (typeof SPEEDS)[number]);
  return SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, index + delta))] ?? DEFAULT_SPEED;
}

/** "1x", "1,5x" (es) / "1.5x" (en), "0,75x". */
export function formatSpeed(speed: number, locale: Locale = DEFAULT_LOCALE): string {
  return `${formatNumber(locale, speed)}x`;
}
