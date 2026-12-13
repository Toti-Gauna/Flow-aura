import { describe, expect, it } from "vitest";

import {
  createDeck,
  createGame,
  flip,
  formatClock,
  hasPendingMiss,
  hideMiss,
  isBetterRecord,
  isFaceUp,
  MEMORIA_BEST_KEY,
  MEMORIA_SIZES,
  memoriaSize,
  pairsOf,
  readMemoriaBest,
  saveMemoriaRecord,
  score,
  stars,
  type MemoriaState,
} from "@/lib/games/memoria";
import { seededRandom } from "@/lib/games/random";

const KEYS = Array.from({ length: 30 }, (_, index) => `titulo-${index}`);

/** Ids de las dos cartas de una pareja. */
function pairIds(state: MemoriaState, pair: string): [number, number] {
  const ids = state.cards.filter((card) => card.pair === pair).map((card) => card.id);
  return [ids[0]!, ids[1]!];
}

/** Dos cartas que no son pareja. */
function mismatch(state: MemoriaState): [number, number] {
  const first = state.cards[0]!;
  const other = state.cards.find((card) => card.pair !== first.pair)!;
  return [first.id, other.id];
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  };
}

describe("mazo", () => {
  it.each(MEMORIA_SIZES)("$id: cada título aparece exactamente dos veces", (size) => {
    const deck = createDeck(KEYS, size, seededRandom(7));
    expect(deck).toHaveLength(size.cols * size.rows);
    expect(deck.map((card) => card.id)).toEqual(deck.map((_, index) => index));
    const counts = new Map<string, number>();
    for (const card of deck) counts.set(card.pair, (counts.get(card.pair) ?? 0) + 1);
    expect(counts.size).toBe(pairsOf(size));
    expect([...counts.values()].every((count) => count === 2)).toBe(true);
  });

  it("misma semilla, mismo mazo; otra semilla, otro", () => {
    const size = memoriaSize("4x4");
    const a = createDeck(KEYS, size, seededRandom(1));
    expect(createDeck(KEYS, size, seededRandom(1))).toEqual(a);
    expect(createDeck(KEYS, size, seededRandom(2))).not.toEqual(a);
  });

  it("ignora claves repetidas y avisa si no alcanzan", () => {
    const size = memoriaSize("4x3");
    expect(() => createDeck(["a", "a", "b"], size, seededRandom(1))).toThrow(/necesita 6/);
    const deck = createDeck([...KEYS.slice(0, 6), ...KEYS.slice(0, 6)], size, seededRandom(1));
    expect(new Set(deck.map((card) => card.pair)).size).toBe(6);
  });

  it("en pantallas angostas las columnas dividen justo la cantidad de cartas", () => {
    for (const size of MEMORIA_SIZES) {
      expect((size.cols * size.rows) % size.narrowCols).toBe(0);
      expect(size.narrowCols).toBeLessThanOrEqual(4);
    }
  });
});

describe("reglas", () => {
  const start = () => createGame(KEYS, "4x3", seededRandom(11));

  it("la primera carta no cuenta jugada y arranca la partida", () => {
    const game = start();
    expect(game.status).toBe("ready");
    const { state, result } = flip(game, 0);
    expect(result).toBe("first");
    expect(state.moves).toBe(0);
    expect(state.status).toBe("playing");
    expect(isFaceUp(state, state.cards[0]!)).toBe(true);
  });

  it("tocar la misma carta dos veces no hace nada", () => {
    const { state } = flip(start(), 0);
    const again = flip(state, 0);
    expect(again.result).toBe("ignored");
    expect(again.state).toBe(state);
  });

  it("una pareja queda encontrada y cuenta una jugada", () => {
    const game = start();
    const [a, b] = pairIds(game, game.cards[0]!.pair);
    const { state, result } = flip(flip(game, a).state, b);
    expect(result).toBe("match");
    expect(state.moves).toBe(1);
    expect(state.open).toEqual([]);
    expect(state.matched).toEqual([game.cards[0]!.pair]);
    expect(flip(state, a).result).toBe("ignored");
  });

  it("si no coinciden quedan a la vista hasta taparlas", () => {
    const game = start();
    const [a, b] = mismatch(game);
    const { state, result } = flip(flip(game, a).state, b);
    expect(result).toBe("miss");
    expect(state.moves).toBe(1);
    expect(hasPendingMiss(state)).toBe(true);
    const hidden = hideMiss(state);
    expect(hidden.open).toEqual([]);
    expect(isFaceUp(hidden, hidden.cards[a]!)).toBe(false);
    expect(hideMiss(hidden)).toBe(hidden);
  });

  it("dar vuelta otra carta con dos a la vista las tapa y empieza la jugada siguiente", () => {
    const game = start();
    const [a, b] = mismatch(game);
    const missed = flip(flip(game, a).state, b).state;
    const third = missed.cards.find((card) => card.id !== a && card.id !== b)!.id;
    const next = flip(missed, third);
    expect(next.result).toBe("first");
    expect(next.state.open).toEqual([third]);
    // También vale tocar una de las dos que estaban a la vista.
    const same = flip(missed, a);
    expect(same.result).toBe("first");
    expect(same.state.open).toEqual([a]);
  });

  it("encontrar la última pareja gana y la partida no acepta más cartas", () => {
    let state = start();
    const pairs = [...new Set(state.cards.map((card) => card.pair))];
    let last = "";
    for (const pair of pairs) {
      const [a, b] = pairIds(state, pair);
      state = flip(state, a).state;
      const step = flip(state, b);
      state = step.state;
      last = step.result;
    }
    expect(last).toBe("won");
    expect(state.status).toBe("won");
    expect(state.moves).toBe(pairs.length);
    expect(flip(state, 0).result).toBe("ignored");
  });

  it("un id que no existe no rompe", () => {
    const game = start();
    expect(flip(game, 99)).toEqual({ state: game, result: "ignored" });
  });
});

describe("puntaje y marcas", () => {
  it("menos jugadas y menos tiempo dan más puntos, con piso", () => {
    expect(score(8, 8, 20)).toBeGreaterThan(score(8, 12, 20));
    expect(score(8, 8, 20)).toBeGreaterThan(score(8, 8, 60));
    expect(score(8, 500, 5000)).toBe(800);
    expect(score(6, 6, 0)).toBe(6000);
  });

  it("estrellas según las jugadas", () => {
    expect(stars(8, 8)).toBe(3);
    expect(stars(8, 12)).toBe(3);
    expect(stars(8, 16)).toBe(2);
    expect(stars(8, 30)).toBe(1);
  });

  it("la marca mejora con menos jugadas o, a igualdad, menos tiempo", () => {
    expect(isBetterRecord({ moves: 10, seconds: 50 }, null)).toBe(true);
    expect(isBetterRecord({ moves: 9, seconds: 90 }, { moves: 10, seconds: 50 })).toBe(true);
    expect(isBetterRecord({ moves: 10, seconds: 40 }, { moves: 10, seconds: 50 })).toBe(true);
    expect(isBetterRecord({ moves: 10, seconds: 50 }, { moves: 10, seconds: 50 })).toBe(false);
    expect(isBetterRecord({ moves: 11, seconds: 10 }, { moves: 10, seconds: 50 })).toBe(false);
  });

  it("guarda la mejor marca por tamaño", () => {
    const storage = memoryStorage();
    expect(readMemoriaBest(storage)).toEqual({});
    expect(saveMemoriaRecord(storage, "4x4", { moves: 12, seconds: 60 }).improved).toBe(true);
    expect(saveMemoriaRecord(storage, "4x4", { moves: 14, seconds: 30 }).improved).toBe(false);
    expect(saveMemoriaRecord(storage, "6x4", { moves: 20, seconds: 90 }).improved).toBe(true);
    expect(readMemoriaBest(storage)).toEqual({
      "4x4": { moves: 12, seconds: 60 },
      "6x4": { moves: 20, seconds: 90 },
    });
  });

  it("ignora lo guardado si está roto", () => {
    expect(readMemoriaBest(memoryStorage({ [MEMORIA_BEST_KEY]: "{no json" }))).toEqual({});
    expect(
      readMemoriaBest(
        memoryStorage({
          [MEMORIA_BEST_KEY]: JSON.stringify({ "4x4": { moves: "x" }, "9x9": { moves: 1 } }),
        }),
      ),
    ).toEqual({});
    expect(readMemoriaBest(undefined)).toEqual({});
  });

  it("formatea el reloj", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(65.9)).toBe("1:05");
    expect(formatClock(-3)).toBe("0:00");
  });
});
