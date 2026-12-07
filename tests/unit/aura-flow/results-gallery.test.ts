import { describe, expect, it } from "vitest";

import {
  GALLERY_KEY,
  GALLERY_MAX_ENTRIES,
  galleryId,
  isSaved,
  readGallery,
  removeFromGallery,
  saveToGallery,
} from "@/lib/games/aura-flow/client/gallery";
import { createMemoryStore } from "@/lib/games/aura-flow/client/storage";
import type { GameResult, RoundRecord, Stroke } from "@/lib/games/aura-flow/protocol";
import {
  bestDrawingRound,
  fastestRound,
  formatSeconds,
  votableRounds,
} from "@/lib/games/aura-flow/results";

const rec = (index: number, overrides: Partial<RoundRecord> = {}): RoundRecord => ({
  index,
  drawerId: "a",
  word: `w${index}`,
  category: "animales",
  difficulty: 1,
  outcome: "solved",
  solvedBy: "b",
  solveMs: 10_000,
  points: 100,
  hintsUsed: 0,
  passed: false,
  ...overrides,
});

const result = (rounds: RoundRecord[]): GameResult => ({
  mode: "classic",
  aura: 0,
  maxAura: 0,
  stars: 1,
  solvedCount: 0,
  playedCount: rounds.length,
  bestCombo: 0,
  roundsPlayed: rounds.length,
  rounds,
});

describe("estadísticas de resultados", () => {
  const game = result([
    rec(0, { solveMs: 9_000 }),
    rec(1, { outcome: "voided", solveMs: null }),
    rec(2, { solveMs: 4_200 }),
    rec(3, { outcome: "unsolved", solveMs: null }),
  ]);

  it("las rondas anuladas no se votan", () => {
    expect(votableRounds(game).map((r) => r.index)).toEqual([0, 2, 3]);
    expect(votableRounds(null)).toEqual([]);
  });

  it("la más rápida", () => {
    expect(fastestRound(game)?.index).toBe(2);
    expect(formatSeconds(4_200)).toBe("4,2 s");
  });

  it("mejor dibujo: más votado, desempata la más rápida, sin votos la más rápida", () => {
    expect(bestDrawingRound(game, [{ round: 3, count: 2 }])).toMatchObject({
      round: { index: 3 },
      votes: 2,
    });
    expect(
      bestDrawingRound(game, [
        { round: 0, count: 1 },
        { round: 2, count: 1 },
      ])?.round.index,
    ).toBe(2);
    expect(bestDrawingRound(game, [])).toMatchObject({ round: { index: 2 }, votes: 0 });
    expect(
      bestDrawingRound(result([rec(0, { outcome: "unsolved", solveMs: null })]), [])?.round.index,
    ).toBe(0);
    expect(bestDrawingRound(result([]), [])).toBeNull();
  });
});

describe("galería local", () => {
  const stroke: Stroke = {
    strokeId: "s1",
    tool: "pen",
    color: 1,
    size: 2,
    points: [1, 2, 3, 4],
    ended: true,
  };
  const entry = (id: string) => ({
    id,
    word: "gato",
    category: "animales",
    drawer: "Ana",
    savedAt: 1,
    strokes: [stroke],
  });

  it("guarda al principio, sin duplicar, y borra", () => {
    const store = createMemoryStore();
    saveToGallery(store, entry("a"));
    saveToGallery(store, entry("b"));
    saveToGallery(store, entry("a"));
    expect(readGallery(store).map((e) => e.id)).toEqual(["a", "b"]);
    expect(isSaved(store, "b")).toBe(true);
    removeFromGallery(store, "b");
    expect(isSaved(store, "b")).toBe(false);
  });

  it(`conserva como mucho ${GALLERY_MAX_ENTRIES} dibujos`, () => {
    const store = createMemoryStore();
    for (let i = 0; i < GALLERY_MAX_ENTRIES + 5; i++) saveToGallery(store, entry(`e${i}`));
    const entries = readGallery(store);
    expect(entries).toHaveLength(GALLERY_MAX_ENTRIES);
    expect(entries[0]!.id).toBe(`e${GALLERY_MAX_ENTRIES + 4}`);
  });

  it("ignora datos corruptos", () => {
    expect(readGallery(createMemoryStore({ [GALLERY_KEY]: "{no" }))).toEqual([]);
    expect(readGallery(createMemoryStore({ [GALLERY_KEY]: '[{"id":1}]' }))).toEqual([]);
  });

  it("id estable por sala, ronda y palabra", () => {
    expect(galleryId("ABCD", 2, "gato")).toBe("ABCD-2-gato");
  });
});
