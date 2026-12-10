import type { TitleSummary } from "@/lib/content/types";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

export interface WatchEpisode {
  season: number;
  number: number;
  name: string;
}

/** Un título a medio ver: alimenta "Seguir viendo" y las recomendaciones. */
export interface ContinueWatching {
  title: TitleSummary;
  /** Episodio en curso (series); `null` en películas y especiales. */
  episode: WatchEpisode | null;
  durationMinutes: number;
  positionMinutes: number;
}

/** Avance 0–1. */
export function watchProgress(
  entry: Pick<ContinueWatching, "durationMinutes" | "positionMinutes">,
) {
  if (entry.durationMinutes <= 0) return 0;
  return Math.min(1, Math.max(0, entry.positionMinutes / entry.durationMinutes));
}

export function remainingMinutes(
  entry: Pick<ContinueWatching, "durationMinutes" | "positionMinutes">,
): number {
  return Math.max(0, Math.ceil(entry.durationMinutes - entry.positionMinutes));
}

/** "Faltan 23 min", "Faltan 1 h 5 min", "Falta 1 min". */
export function formatRemaining(minutes: number, locale: Locale = DEFAULT_LOCALE): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (locale === "en") {
    if (minutes <= 1) return "1 min left";
    if (minutes < 60) return `${minutes} min left`;
    return rest === 0 ? `${hours} h left` : `${hours} h ${rest} min left`;
  }
  if (minutes <= 1) return "Falta 1 min";
  if (minutes < 60) return `Faltan ${minutes} min`;
  return rest === 0 ? `Faltan ${hours} h` : `Faltan ${hours} h ${rest} min`;
}

/** "T2 · E5" / "S2 · E5" para series; vacío en películas. */
export function episodeLabel(
  episode: WatchEpisode | null,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (!episode) return "";
  return `${locale === "en" ? "S" : "T"}${episode.season} · E${episode.number}`;
}

/**
 * Progreso de un episodio según lo que se está viendo: los anteriores al actual cuentan como
 * vistos, el actual tiene su avance y los siguientes, nada.
 */
export function episodeProgress(
  entry: Pick<ContinueWatching, "episode" | "durationMinutes" | "positionMinutes"> | null,
  season: number,
  episode: number,
): number {
  const current = entry?.episode;
  if (!entry || !current) return 0;
  if (season < current.season || (season === current.season && episode < current.number)) {
    return 1;
  }
  if (season === current.season && episode === current.number) return watchProgress(entry);
  return 0;
}
