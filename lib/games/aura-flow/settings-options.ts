import { DRAW_SECONDS, EXTRA_SECONDS_MAX, MIN_AUTO_ROUNDS, ROUNDS_PER_PLAYER } from "./constants";
import type { GameMode, Language, Phase, Settings } from "./protocol";

/** Opciones y textos de los ajustes de partida, compartidos por la TV y el celular anfitrión. */

export const MODE_OPTIONS: readonly { value: GameMode; label: string; description: string }[] = [
  { value: "classic", label: "Clásico", description: "Rondas con tiempo a elección" },
  { value: "lightning", label: "Relámpago", description: "40 s por ronda, palabras más fáciles" },
  { value: "marathon", label: "Maratón", description: "Sin límite: hasta perder las 3 chispas" },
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
export function roundsLabel(rounds: number | null, playerCount: number, short = false): string {
  if (rounds !== null) return short ? `${rounds}` : `${rounds} rondas`;
  const auto = Math.max(MIN_AUTO_ROUNDS, ROUNDS_PER_PLAYER * playerCount);
  return short ? `Auto (${auto})` : `Automático (${auto})`;
}

export function modeLabel(mode: GameMode): string {
  return MODE_OPTIONS.find((option) => option.value === mode)?.label ?? mode;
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

export const PHASE_LABELS: Record<Phase, string> = {
  LOBBY: "Sala de espera",
  ROUND_INTRO: "Nueva ronda",
  CHOOSING: "Eligiendo palabra",
  DRAWING: "A dibujar",
  REVEAL: "Revelación",
  RESULTS: "Resultados",
};
