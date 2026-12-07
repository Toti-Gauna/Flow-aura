import { MIN_PLAYERS } from "../constants";
import type { GameResult, RoundRecord } from "../protocol";

/**
 * Eventos de Aura Flow para el motor de gamificación de Flow Aura. Los calcula siempre el
 * servidor a partir del resultado autoritativo de la partida (nunca el cliente).
 */

export type MetaEventType =
  | "AURAFLOW_GAME_COMPLETED"
  | "AURAFLOW_WORD_SOLVED"
  | "AURAFLOW_PERFECT_ROUND"
  | "AURAFLOW_STARS_EARNED";

export interface MetaEvent {
  type: MetaEventType;
  playerId: string;
  /** Ronda (palabra resuelta, ronda perfecta) o estrellas ganadas. */
  round?: number;
  stars?: number;
  role?: "drawer" | "guesser";
}

export interface ReportPlayer {
  playerId: string;
  /** Cuenta de Flow Aura, si la persona entró con sesión. Los invitados no suman XP. */
  accountId: string | null;
  /** ¿Seguía en la sala al terminar? Quien se fue no cobra la partida. */
  connected: boolean;
}

export interface GameReport {
  code: string;
  endedAt: number;
  result: GameResult;
  players: readonly ReportPlayer[];
}

export type Ineligible = "solo" | "too_short";

/** Una ronda perfecta: resuelta sin pistas, sin pasar y en menos de 20 segundos. */
export const PERFECT_ROUND_MS = 20_000;
/** Rondas válidas (no anuladas) que hacen falta para que la partida cuente. */
export const MIN_COUNTED_ROUNDS = 2;

/** ¿La partida cuenta para la meta? No cuenta jugada en soledad ni si fue demasiado corta. */
export function ineligibility(report: GameReport): Ineligible | null {
  if (report.players.filter((p) => p.connected).length < MIN_PLAYERS) return "solo";
  if (report.result.playedCount < MIN_COUNTED_ROUNDS) return "too_short";
  return null;
}

export function isPerfectRound(round: RoundRecord): boolean {
  return (
    round.outcome === "solved" &&
    round.hintsUsed === 0 &&
    !round.passed &&
    round.solveMs !== null &&
    round.solveMs < PERFECT_ROUND_MS
  );
}

/** Eventos por jugador presente al final. Vacío si la partida no cuenta. */
export function gameEvents(report: GameReport): MetaEvent[] {
  if (ineligibility(report) !== null) return [];
  const { result } = report;
  const events: MetaEvent[] = [];
  for (const player of report.players) {
    if (!player.connected) continue;
    const id = player.playerId;
    events.push({ type: "AURAFLOW_GAME_COMPLETED", playerId: id });
    if (result.stars !== null && result.stars > 0) {
      events.push({ type: "AURAFLOW_STARS_EARNED", playerId: id, stars: result.stars });
    }
    for (const round of result.rounds) {
      if (round.outcome !== "solved") continue;
      const role = round.drawerId === id ? "drawer" : round.solvedBy === id ? "guesser" : null;
      if (!role) continue;
      events.push({ type: "AURAFLOW_WORD_SOLVED", playerId: id, round: round.index, role });
      if (isPerfectRound(round)) {
        events.push({ type: "AURAFLOW_PERFECT_ROUND", playerId: id, round: round.index, role });
      }
    }
  }
  return events;
}
