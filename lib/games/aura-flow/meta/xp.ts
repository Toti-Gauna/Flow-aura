import type { GameResult } from "../protocol";
import { gameEvents, type GameReport, type MetaEvent, type MetaEventType } from "./events";

/** XP por evento (las estrellas suman por estrella). Sin ventajas pagas: solo se gana jugando. */
export const XP_PER_EVENT: Record<MetaEventType, number> = {
  AURAFLOW_GAME_COMPLETED: 40,
  AURAFLOW_WORD_SOLVED: 10,
  AURAFLOW_PERFECT_ROUND: 15,
  AURAFLOW_STARS_EARNED: 20,
};

/** Tope diario de XP de Aura Flow por cuenta. */
export const DAILY_XP_CAP = 300;

export function xpFor(events: readonly MetaEvent[]): number {
  return events.reduce(
    (total, event) =>
      total +
      (event.type === "AURAFLOW_STARS_EARNED"
        ? XP_PER_EVENT[event.type] * (event.stars ?? 0)
        : XP_PER_EVENT[event.type]),
    0,
  );
}

/** XP que efectivamente se otorga hoy, respetando el tope. */
export function capDaily(xp: number, earnedToday: number): number {
  return Math.max(0, Math.min(xp, DAILY_XP_CAP - earnedToday));
}

export interface XpGrant {
  accountId: string;
  xp: number;
  events: MetaEvent[];
}

/**
 * Lo que se acredita a cada cuenta al terminar una partida. Los invitados se saltean (se
 * juega igual, sin XP). `earnedToday` viene del ledger del motor de gamificación.
 */
export function rewardsFor(
  report: GameReport,
  earnedToday: (accountId: string) => number,
): XpGrant[] {
  const events = gameEvents(report);
  const grants: XpGrant[] = [];
  for (const player of report.players) {
    if (!player.accountId) continue;
    const own = events.filter((event) => event.playerId === player.playerId);
    if (own.length === 0) continue;
    grants.push({
      accountId: player.accountId,
      xp: capDaily(xpFor(own), earnedToday(player.accountId)),
      events: own,
    });
  }
  return grants;
}

/** Cuánto XP sumaría esta partida con una cuenta (lo muestra el celular de un invitado). */
export function xpPreview(result: GameResult, playerId: string, connectedPlayers: number): number {
  const players = Array.from({ length: Math.max(connectedPlayers, 1) }, (_, i) => ({
    playerId: i === 0 ? playerId : `otro-${i}`,
    accountId: null,
    connected: true,
  }));
  const events = gameEvents({ code: "", endedAt: 0, result, players });
  return Math.min(DAILY_XP_CAP, xpFor(events.filter((event) => event.playerId === playerId)));
}
