import { formatNumber } from "@/lib/i18n/format";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

import type { GameResult, RoundRecord, VoteTally } from "./protocol";

/** Estadísticas de la pantalla de resultados (todas cooperativas: nada es individual). */

/** Rondas que tienen dibujo para votar o mirar (las anuladas no cuentan). */
export function votableRounds(result: GameResult | null): RoundRecord[] {
  return result ? result.rounds.filter((round) => round.outcome !== "voided") : [];
}

/** La ronda que el equipo resolvió más rápido. */
export function fastestRound(result: GameResult | null): RoundRecord | null {
  let best: RoundRecord | null = null;
  for (const round of result?.rounds ?? []) {
    if (round.outcome !== "solved" || round.solveMs === null) continue;
    if (!best || round.solveMs < best.solveMs!) best = round;
  }
  return best;
}

/**
 * El "mejor dibujo": el más votado; si empatan, el que se resolvió más rápido. Sin votos,
 * el más rápido; y si nada se resolvió, la última ronda con dibujo.
 */
export function bestDrawingRound(
  result: GameResult | null,
  votes: readonly VoteTally[],
): { round: RoundRecord; votes: number } | null {
  const rounds = votableRounds(result);
  if (rounds.length === 0) return null;
  const top = votes[0]?.count ?? 0;
  if (top > 0) {
    const leaders = new Set(votes.filter((v) => v.count === top).map((v) => v.round));
    const candidates = rounds.filter((round) => leaders.has(round.index));
    const pick = [...candidates].sort(
      (a, b) => (a.solveMs ?? Infinity) - (b.solveMs ?? Infinity) || a.index - b.index,
    )[0];
    if (pick) return { round: pick, votes: top };
  }
  const fallback = fastestRound(result) ?? rounds.at(-1)!;
  return { round: fallback, votes: 0 };
}

/** "4,2 s" / "4.2 s" */
export function formatSeconds(ms: number, locale: Locale = DEFAULT_LOCALE): string {
  return `${formatNumber(locale, ms / 1000, { maximumFractionDigits: 1 })} s`;
}
