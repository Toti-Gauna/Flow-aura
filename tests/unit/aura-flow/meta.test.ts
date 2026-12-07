import { describe, expect, it } from "vitest";

import {
  EMPTY_PROGRESS,
  unlockedAchievements,
  updateProgress,
  weekKey,
} from "@/lib/games/aura-flow/meta/achievements";
import {
  gameEvents,
  ineligibility,
  isPerfectRound,
  type GameReport,
} from "@/lib/games/aura-flow/meta/events";
import {
  capDaily,
  DAILY_XP_CAP,
  rewardsFor,
  xpFor,
  xpPreview,
} from "@/lib/games/aura-flow/meta/xp";
import type { GameResult, RoundRecord } from "@/lib/games/aura-flow/protocol";

function round(overrides: Partial<RoundRecord> = {}): RoundRecord {
  return {
    index: 0,
    drawerId: "a",
    word: "gato",
    category: "animales",
    difficulty: 1,
    outcome: "solved",
    solvedBy: "b",
    solveMs: 12_000,
    points: 100,
    hintsUsed: 0,
    passed: false,
    ...overrides,
  };
}

function result(rounds: RoundRecord[], overrides: Partial<GameResult> = {}): GameResult {
  return {
    mode: "classic",
    aura: 300,
    maxAura: 400,
    stars: 2,
    solvedCount: rounds.filter((r) => r.outcome === "solved").length,
    playedCount: rounds.filter((r) => r.outcome !== "voided").length,
    bestCombo: 2,
    roundsPlayed: rounds.length,
    rounds,
    ...overrides,
  };
}

function report(game: GameResult, players = ["a", "b", "c"]): GameReport {
  return {
    code: "ABCD",
    endedAt: Date.UTC(2026, 11, 9, 20),
    result: game,
    players: players.map((id) => ({ playerId: id, accountId: `acc-${id}`, connected: true })),
  };
}

const ROUNDS = [
  round({ index: 0, drawerId: "a", solvedBy: "b", solveMs: 8_000 }),
  round({ index: 1, drawerId: "b", solvedBy: "c", solveMs: 30_000 }),
  round({ index: 2, drawerId: "c", outcome: "unsolved", solvedBy: null, solveMs: null }),
];

describe("eventos de partida", () => {
  it("la partida no cuenta en soledad ni si es demasiado corta", () => {
    expect(ineligibility(report(result(ROUNDS), ["a"]))).toBe("solo");
    expect(ineligibility(report(result(ROUNDS.slice(0, 1))))).toBe("too_short");
    expect(ineligibility(report(result(ROUNDS)))).toBeNull();
    expect(gameEvents(report(result(ROUNDS), ["a"]))).toEqual([]);
  });

  it("ronda perfecta: resuelta, sin pistas, sin pasar y en menos de 20 s", () => {
    expect(isPerfectRound(round())).toBe(true);
    expect(isPerfectRound(round({ hintsUsed: 1 }))).toBe(false);
    expect(isPerfectRound(round({ passed: true }))).toBe(false);
    expect(isPerfectRound(round({ solveMs: 20_000 }))).toBe(false);
    expect(isPerfectRound(round({ outcome: "unsolved", solveMs: null }))).toBe(false);
  });

  it("emite los cuatro tipos de evento a quien corresponde", () => {
    const events = gameEvents(report(result(ROUNDS)));
    const of = (id: string) => events.filter((e) => e.playerId === id).map((e) => e.type);
    expect(of("a")).toEqual([
      "AURAFLOW_GAME_COMPLETED",
      "AURAFLOW_STARS_EARNED",
      "AURAFLOW_WORD_SOLVED",
      "AURAFLOW_PERFECT_ROUND",
    ]);
    expect(of("c")).toEqual([
      "AURAFLOW_GAME_COMPLETED",
      "AURAFLOW_STARS_EARNED",
      "AURAFLOW_WORD_SOLVED",
    ]);
  });

  it("quien se fue antes del final no cobra", () => {
    const base = report(result(ROUNDS), ["a", "b", "c"]);
    const left = {
      ...base,
      players: base.players.map((p) => ({ ...p, connected: p.playerId !== "b" })),
    };
    expect(gameEvents(left).some((e) => e.playerId === "b")).toBe(false);
  });
});

describe("XP", () => {
  it("suma por evento y las estrellas por estrella", () => {
    const events = gameEvents(report(result(ROUNDS))).filter((e) => e.playerId === "a");
    expect(xpFor(events)).toBe(40 + 2 * 20 + 10 + 15);
  });

  it("respeta el tope diario", () => {
    expect(capDaily(100, 0)).toBe(100);
    expect(capDaily(100, DAILY_XP_CAP - 30)).toBe(30);
    expect(capDaily(100, DAILY_XP_CAP + 50)).toBe(0);
  });

  it("acredita solo a cuentas; los invitados juegan sin XP", () => {
    const base = report(result(ROUNDS));
    const withGuest = {
      ...base,
      players: base.players.map((p) => (p.playerId === "c" ? { ...p, accountId: null } : p)),
    };
    const grants = rewardsFor(withGuest, (account) => (account === "acc-b" ? 290 : 0));
    expect(grants.map((g) => g.accountId)).toEqual(["acc-a", "acc-b"]);
    expect(grants[1]!.xp).toBe(10);
  });

  it("la vista previa coincide con lo que ganaría una cuenta", () => {
    const game = result(ROUNDS);
    const [grant] = rewardsFor(report(game), () => 0);
    expect(xpPreview(game, "a", 3)).toBe(grant!.xp);
    expect(xpPreview(game, "a", 1)).toBe(0);
  });
});

describe("logros y misiones", () => {
  it("weekKey devuelve el lunes de la semana (UTC)", () => {
    expect(weekKey(Date.UTC(2026, 11, 9))).toBe("2026-12-07");
    expect(weekKey(Date.UTC(2026, 11, 13, 23))).toBe("2026-12-07");
    expect(weekKey(Date.UTC(2026, 11, 14))).toBe("2026-12-14");
  });

  it("actualiza el progreso y desbloquea Pincel de oro a las 10 rondas rápidas", () => {
    let progress = EMPTY_PROGRESS;
    const game = report(result(ROUNDS, { stars: 3 }));
    for (let i = 0; i < 10; i++) progress = updateProgress(progress, game, "a");
    expect(progress).toMatchObject({ gamesCompleted: 10, fastDraws: 10, threeStarGames: 10 });
    expect(progress.week).toEqual({ key: "2026-12-07", games: 10 });
    expect(unlockedAchievements(progress)).toEqual(
      expect.arrayContaining(["primer-trazo", "pincel-de-oro", "equipazo"]),
    );
  });

  it("una partida que no cuenta no mueve el progreso", () => {
    const solo = report(result(ROUNDS), ["a"]);
    expect(updateProgress(EMPTY_PROGRESS, solo, "a")).toBe(EMPTY_PROGRESS);
  });
});
