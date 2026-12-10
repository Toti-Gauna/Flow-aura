import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

import { DRAW_SECONDS, EXTRA_SECONDS_MAX, MIN_AUTO_ROUNDS, ROUNDS_PER_PLAYER } from "./constants";
import type { GameMode, Language, Phase, Settings } from "./protocol";

type Localized = Readonly<Record<Locale, string>>;

/** Opciones y textos de los ajustes de partida, compartidos por la TV y el celular anfitrión. */

export const MODE_OPTIONS: readonly {
  value: GameMode;
  label: Localized;
  description: Localized;
}[] = [
  {
    value: "classic",
    label: { es: "Clásico", en: "Classic" },
    description: { es: "Rondas con tiempo a elección", en: "Rounds with the time you choose" },
  },
  {
    value: "lightning",
    label: { es: "Relámpago", en: "Lightning" },
    description: {
      es: "40 s por ronda, palabras más fáciles",
      en: "40 s per round, easier words",
    },
  },
  {
    value: "marathon",
    label: { es: "Maratón", en: "Marathon" },
    description: {
      es: "Sin límite: hasta perder las 3 chispas",
      en: "No limit: until you lose all 3 sparks",
    },
  },
];

export const LANGUAGE_OPTIONS: readonly { value: Language; label: string }[] = [
  { value: "es-AR", label: "Español" },
  { value: "en", label: "English" },
  { value: "pt-BR", label: "Português" },
];

/** "Español", "English · Kids"… */
export function wordsLabel(settings: Pick<Settings, "language" | "kidsMode">): string {
  const language =
    LANGUAGE_OPTIONS.find((option) => option.value === settings.language)?.label ??
    settings.language;
  return settings.kidsMode ? `${language} · Kids` : language;
}

export const ROUND_OPTIONS: readonly (number | null)[] = [null, 4, 6, 8, 10, 12, 16, 20];

export const DRAW_SECONDS_OPTIONS: readonly number[] = range(
  DRAW_SECONDS.min,
  DRAW_SECONDS.max,
  15,
);

export const EXTRA_SECONDS_OPTIONS: readonly number[] = range(0, EXTRA_SECONDS_MAX, 10);

function range(from: number, to: number, step: number): number[] {
  const values: number[] = [];
  for (let value = from; value <= to; value += step) values.push(value);
  return values;
}

/** `short` para espacios chicos (TV compacta): "Auto (6)" y "8". */
export function roundsLabel(
  rounds: number | null,
  playerCount: number,
  short = false,
  locale: Locale = DEFAULT_LOCALE,
): string {
  const en = locale === "en";
  if (rounds !== null) return short ? `${rounds}` : `${rounds} ${en ? "rounds" : "rondas"}`;
  const auto = Math.max(MIN_AUTO_ROUNDS, ROUNDS_PER_PLAYER * playerCount);
  return short ? `Auto (${auto})` : `${en ? "Automatic" : "Automático"} (${auto})`;
}

export function modeLabel(mode: GameMode, locale: Locale = DEFAULT_LOCALE): string {
  return MODE_OPTIONS.find((option) => option.value === mode)?.label[locale] ?? mode;
}

/** Segundos efectivos de dibujo según el modo (en relámpago el tiempo es fijo). */
export function effectiveDrawSeconds(settings: Settings): number {
  const base = settings.mode === "lightning" ? DRAW_SECONDS.lightning : settings.drawSeconds;
  return base + settings.extraSeconds;
}

/** Elige el valor siguiente o anterior de una lista de opciones (sin dar la vuelta). */
export function stepOption<T>(options: readonly T[], current: T, delta: -1 | 1): T {
  const index = options.indexOf(current);
  if (index === -1) return options[0]!;
  return options[Math.min(options.length - 1, Math.max(0, index + delta))]!;
}

export const PHASE_LABELS: Readonly<Record<Locale, Record<Phase, string>>> = {
  es: {
    LOBBY: "Sala de espera",
    ROUND_INTRO: "Nueva ronda",
    CHOOSING: "Eligiendo palabra",
    DRAWING: "A dibujar",
    REVEAL: "Revelación",
    RESULTS: "Resultados",
  },
  en: {
    LOBBY: "Lobby",
    ROUND_INTRO: "New round",
    CHOOSING: "Choosing a word",
    DRAWING: "Drawing",
    REVEAL: "Reveal",
    RESULTS: "Results",
  },
};
