import {
  gameEvents,
  ineligibility,
  type GameReport,
} from "../../../lib/games/aura-flow/meta/events";

/**
 * Resumen de cada partida terminada, una línea JSON por partida (sin nombres ni datos
 * personales). Es el lugar donde, con cuentas (fase 9), se acreditan XP y logros con
 * `meta/xp.ts` (`rewardsFor`) contra el ledger del motor de gamificación.
 */
export function gameSummary(report: GameReport): Record<string, unknown> {
  const { result } = report;
  return {
    event: "aura-flow.game",
    code: report.code,
    mode: result.mode,
    rounds: result.roundsPlayed,
    solved: result.solvedCount,
    stars: result.stars,
    players: report.players.filter((p) => p.connected).length,
    counted: ineligibility(report) ?? "yes",
    metaEvents: gameEvents(report).length,
  };
}
