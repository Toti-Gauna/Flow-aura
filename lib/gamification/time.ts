/**
 * Calendario del motor: días, semanas (ISO, de lunes a domingo) y temporadas de 90 días, en la
 * hora local del dispositivo (una racha se cuenta en los días de quien mira).
 */
import type { Locale } from "@/lib/i18n/locales";

const DAY_MS = 86_400_000;

const pad = (value: number) => String(value).padStart(2, "0");

/** `AAAA-MM-DD` en hora local. */
export function dayKey(at: number | Date): string {
  const date = new Date(at);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Medianoche local de un día `AAAA-MM-DD` (ms). */
export function dayStart(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1).getTime();
}

/** Días de calendario entre dos días (`b - a`); tolera los cambios de horario. */
export function daysBetween(a: string, b: string): number {
  return Math.round((dayStart(b) - dayStart(a)) / DAY_MS);
}

/** Día `offset` días después de `key`. */
export function addDays(key: string, offset: number): string {
  const [year, month, day] = key.split("-").map(Number);
  return dayKey(new Date(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + offset));
}

/** Semana ISO: `AAAA-Wss` (el año es el del jueves de esa semana). */
export function weekKey(at: number | Date): string {
  const date = new Date(at);
  const local = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const weekday = (local.getDay() + 6) % 7;
  local.setDate(local.getDate() - weekday + 3);
  const firstThursday = new Date(local.getFullYear(), 0, 4);
  const firstWeekday = (firstThursday.getDay() + 6) % 7;
  firstThursday.setDate(firstThursday.getDate() - firstWeekday + 3);
  const week = 1 + Math.round((local.getTime() - firstThursday.getTime()) / (7 * DAY_MS));
  return `${local.getFullYear()}-W${pad(week)}`;
}

/** Comparación de claves de período del mismo tipo (`AAAA-MM-DD`, `AAAA-Wss`, `sN`). */
export function comparePeriod(a: string, b: string): number {
  if (a.startsWith("s") && b.startsWith("s")) return Number(a.slice(1)) - Number(b.slice(1));
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Las temporadas duran 90 días desde el 1 de noviembre de 2026. */
export const SEASON_DAYS = 90;
const SEASON_EPOCH = "2026-11-01";
const SEASON_NAMES: Readonly<Record<Locale, readonly string[]>> = {
  es: [
    "Temporada Aurora",
    "Temporada Boreal",
    "Temporada Cénit",
    "Temporada Marea",
    "Temporada Eclipse",
    "Temporada Halo",
  ],
  en: [
    "Aurora Season",
    "Boreal Season",
    "Zenith Season",
    "Tide Season",
    "Eclipse Season",
    "Halo Season",
  ],
};

export interface Season {
  /** `s1`, `s2`… */
  key: string;
  number: number;
  name: Readonly<Record<Locale, string>>;
  /** Primer y último día (`AAAA-MM-DD`). */
  start: string;
  end: string;
  /** Días que quedan, contando hoy (1 el último día). */
  daysLeft: number;
}

export function seasonOf(at: number | Date): Season {
  const today = dayKey(at);
  const index = Math.max(0, Math.floor(daysBetween(SEASON_EPOCH, today) / SEASON_DAYS));
  const start = addDays(SEASON_EPOCH, index * SEASON_DAYS);
  const end = addDays(start, SEASON_DAYS - 1);
  return {
    key: `s${index + 1}`,
    number: index + 1,
    name: {
      es: SEASON_NAMES.es[index % SEASON_NAMES.es.length] ?? "Temporada Aurora",
      en: SEASON_NAMES.en[index % SEASON_NAMES.en.length] ?? "Aurora Season",
    },
    start,
    end,
    daysLeft: Math.max(1, daysBetween(today, end) + 1),
  };
}
