import { ineligibility, PERFECT_ROUND_MS, type GameReport } from "./events";

/**
 * Logros, misiones y cosméticos de Aura Flow para el Aura Hub. El progreso es por cuenta y
 * lo guarda el motor de gamificación; acá están las reglas (puras) para actualizarlo.
 */

export interface AuraFlowProgress {
  gamesCompleted: number;
  /** Rondas resueltas en menos de 20 s con esta persona dibujando. */
  fastDraws: number;
  threeStarGames: number;
  bestMarathon: number;
  /** Aciertos propios en menos de 5 s. */
  instantGuesses: number;
  /** Partidas de la semana actual (`weekKey` = lunes ISO, AAAA-MM-DD). */
  week: { key: string; games: number };
}

export const EMPTY_PROGRESS: AuraFlowProgress = {
  gamesCompleted: 0,
  fastDraws: 0,
  threeStarGames: 0,
  bestMarathon: 0,
  instantGuesses: 0,
  week: { key: "", games: 0 },
};

export interface Achievement {
  id: string;
  name: string;
  description: string;
  goal: number;
  progress: (p: AuraFlowProgress) => number;
}

export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: "primer-trazo",
    name: "Primer trazo",
    description: "Terminá tu primera partida de Aura Flow.",
    goal: 1,
    progress: (p) => p.gamesCompleted,
  },
  {
    id: "pincel-de-oro",
    name: "Pincel de oro",
    description: "10 rondas resueltas en menos de 20 s mientras dibujabas.",
    goal: 10,
    progress: (p) => p.fastDraws,
  },
  {
    id: "equipazo",
    name: "Equipazo",
    description: "Ganá una partida con 3 estrellas.",
    goal: 1,
    progress: (p) => p.threeStarGames,
  },
  {
    id: "maratonista",
    name: "Maratonista",
    description: "Llegá a 15 rondas en el modo Maratón.",
    goal: 15,
    progress: (p) => p.bestMarathon,
  },
  {
    id: "lectura-de-mente",
    name: "Lectura de mente",
    description: "Acertá 5 veces en menos de 5 segundos.",
    goal: 5,
    progress: (p) => p.instantGuesses,
  },
];

export interface Mission {
  id: string;
  name: string;
  goal: number;
  progress: (p: AuraFlowProgress, weekKey: string) => number;
}

export const MISSIONS: readonly Mission[] = [
  {
    id: "aura-flow-semanal",
    name: "Jugá 3 partidas de Aura Flow esta semana",
    goal: 3,
    progress: (p, weekKey) => (p.week.key === weekKey ? p.week.games : 0),
  },
];

export type CosmeticKind = "ink" | "trail" | "frame" | "pack";

export interface Cosmetic {
  id: string;
  kind: CosmeticKind;
  name: string;
  /** Cómo se desbloquea: un logro, el pase de temporada o el nivel de la cuenta. */
  unlock: { achievement: string } | { seasonPass: true } | { level: number };
}

/** Desbloqueables puramente estéticos: nada da ventaja dentro de la partida. */
export const COSMETICS: readonly Cosmetic[] = [
  { id: "tinta-oro", kind: "ink", name: "Tinta dorada", unlock: { achievement: "pincel-de-oro" } },
  { id: "tinta-aurora", kind: "ink", name: "Tinta aurora", unlock: { seasonPass: true } },
  { id: "estela-cometa", kind: "trail", name: "Estela de cometa", unlock: { level: 5 } },
  {
    id: "estela-chispas",
    kind: "trail",
    name: "Estela de chispas",
    unlock: { achievement: "lectura-de-mente" },
  },
  {
    id: "marco-estrellas",
    kind: "frame",
    name: "Marco de estrellas",
    unlock: { achievement: "equipazo" },
  },
  {
    id: "marco-maraton",
    kind: "frame",
    name: "Marco de maratón",
    unlock: { achievement: "maratonista" },
  },
  {
    id: "pack-cine-nacional",
    kind: "pack",
    name: "Pack temático: cine de acá",
    unlock: { seasonPass: true },
  },
  { id: "pack-verano", kind: "pack", name: "Pack temático: verano", unlock: { seasonPass: true } },
];

/** Lunes (UTC) de la semana de `time`, como AAAA-MM-DD. */
export function weekKey(time: number): string {
  const date = new Date(time);
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day);
  return date.toISOString().slice(0, 10);
}

/** Suma una partida al progreso de un jugador (solo si la partida cuenta). */
export function updateProgress(
  progress: AuraFlowProgress,
  report: GameReport,
  playerId: string,
): AuraFlowProgress {
  const player = report.players.find((p) => p.playerId === playerId);
  if (!player?.connected || ineligibility(report) !== null) return progress;
  const { result } = report;
  const fastDraws = result.rounds.filter(
    (r) =>
      r.outcome === "solved" &&
      r.drawerId === playerId &&
      r.solveMs !== null &&
      r.solveMs < PERFECT_ROUND_MS,
  ).length;
  const instant = result.rounds.filter(
    (r) => r.solvedBy === playerId && r.solveMs !== null && r.solveMs < 5_000,
  ).length;
  const key = weekKey(report.endedAt);
  return {
    gamesCompleted: progress.gamesCompleted + 1,
    fastDraws: progress.fastDraws + fastDraws,
    threeStarGames: progress.threeStarGames + (result.stars === 3 ? 1 : 0),
    bestMarathon:
      result.mode === "marathon"
        ? Math.max(progress.bestMarathon, result.roundsPlayed)
        : progress.bestMarathon,
    instantGuesses: progress.instantGuesses + instant,
    week: { key, games: (progress.week.key === key ? progress.week.games : 0) + 1 },
  };
}

export function unlockedAchievements(progress: AuraFlowProgress): string[] {
  return ACHIEVEMENTS.filter((a) => a.progress(progress) >= a.goal).map((a) => a.id);
}
