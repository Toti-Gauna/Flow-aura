import { describe, expect, it } from "vitest";

import {
  CATEGORIES,
  GeneralaPrivateViewSchema,
  GeneralaPublicViewSchema,
  GeneralaStateSchema,
  applyInput,
  autoCategory,
  createGenerala,
  currentPlayer,
  finishNow,
  hold,
  makes,
  openCategories,
  privateView,
  publicView,
  roll,
  score,
  scoreFor,
  scoreOptions,
  standings,
  total,
  type GeneralaState,
} from "@/lib/games/generala/engine";
import { seededRandom } from "@/lib/games/random";

const PLAYERS = [
  { id: "a", name: "Ana", color: "#00ddb3" },
  { id: "b", name: "Beto", color: "#ff5c8a" },
  { id: "c", name: "Caro", color: "#ffc23d" },
];

/** Un "azar" que saca los valores de dado pedidos, en orden. */
const dice = (...values: number[]) => {
  let index = 0;
  return () => ((values[index++ % values.length] ?? 1) - 1) / 6 + 0.01;
};
const game = (count = 2, options = {}) => createGenerala(PLAYERS.slice(0, count), options);
const must = (state: GeneralaState | null): GeneralaState => {
  expect(state).not.toBeNull();
  return state!;
};

describe("Generala: puntajes", () => {
  it("los números suman los dados de ese número", () => {
    expect(scoreFor([1, 1, 3, 4, 1], "n1")).toBe(3);
    expect(scoreFor([6, 6, 6, 2, 1], "n6")).toBe(18);
    expect(scoreFor([6, 6, 6, 2, 1], "n5")).toBe(0);
  });

  it("escalera: 1-5, 2-6 y 3-4-5-6-1, en cualquier orden", () => {
    expect(scoreFor([5, 3, 1, 4, 2], "escalera")).toBe(20);
    expect(scoreFor([2, 3, 4, 5, 6], "escalera")).toBe(20);
    expect(scoreFor([3, 4, 5, 6, 1], "escalera")).toBe(20);
    expect(scoreFor([1, 2, 3, 4, 6], "escalera")).toBe(0);
    expect(scoreFor([1, 2, 3, 4, 4], "escalera")).toBe(0);
  });

  it("full, póker y generala", () => {
    expect(scoreFor([2, 2, 5, 5, 5], "full")).toBe(30);
    expect(scoreFor([5, 5, 5, 5, 5], "full")).toBe(0);
    expect(scoreFor([2, 2, 5, 5, 1], "full")).toBe(0);
    expect(scoreFor([4, 4, 4, 4, 1], "poker")).toBe(40);
    expect(scoreFor([4, 4, 4, 4, 4], "poker")).toBe(40);
    expect(scoreFor([4, 4, 4, 1, 1], "poker")).toBe(0);
    expect(scoreFor([3, 3, 3, 3, 3], "generala")).toBe(50);
    expect(scoreFor([3, 3, 3, 3, 2], "generala")).toBe(0);
  });

  it("servida suma 5 en escalera, full y póker, y nada en lo demás", () => {
    expect(scoreFor([1, 2, 3, 4, 5], "escalera", { servida: true })).toBe(25);
    expect(scoreFor([2, 2, 5, 5, 5], "full", { servida: true })).toBe(35);
    expect(scoreFor([4, 4, 4, 4, 1], "poker", { servida: true })).toBe(45);
    expect(scoreFor([3, 3, 3, 3, 3], "generala", { servida: true })).toBe(50);
    expect(scoreFor([3, 3, 3, 1, 2], "n3", { servida: true })).toBe(9);
    expect(scoreFor([1, 2, 3, 4, 6], "escalera", { servida: true })).toBe(0);
  });

  it("la doble vale 100 solo con la generala ya anotada", () => {
    const five = [6, 6, 6, 6, 6];
    expect(scoreFor(five, "doble")).toBe(0);
    expect(scoreFor(five, "doble", { sheet: { generala: 0 } })).toBe(0);
    expect(scoreFor(five, "doble", { sheet: { generala: 50 } })).toBe(100);
    expect(scoreFor([6, 6, 6, 6, 1], "doble", { sheet: { generala: 50 } })).toBe(0);
  });

  it("makes y total", () => {
    expect(makes([1, 2, 3, 4, 5], "escalera")).toBe(true);
    expect(makes([1, 2, 3, 4, 5], "n6")).toBe(false);
    expect(total({ n1: 3, full: 30, generala: 0 })).toBe(33);
    expect(openCategories({ n1: 3, full: 30 })).toHaveLength(CATEGORIES.length - 2);
  });
});

describe("Generala: turno", () => {
  it("arranca con el primer jugador y sin tiros", () => {
    const state = game();
    expect(currentPlayer(state).id).toBe("a");
    expect(state.rolls).toBe(0);
    expect(scoreOptions(state)).toEqual([]);
    expect(GeneralaStateSchema.safeParse(state).success).toBe(true);
    expect(() => createGenerala([])).toThrow();
  });

  it("solo tira quien tiene el turno, hasta tres veces", () => {
    let state = game();
    expect(roll(state, "b", dice(1))).toBeNull();
    state = must(roll(state, "a", dice(1, 2, 3, 4, 6)));
    expect(state.dice).toEqual([1, 2, 3, 4, 6]);
    state = must(roll(state, "a", dice(2)));
    state = must(roll(state, "a", dice(3)));
    expect(state.rolls).toBe(3);
    expect(roll(state, "a", dice(4))).toBeNull();
  });

  it("no se anota ni se guarda antes de tirar", () => {
    const state = game();
    expect(score(state, "a", "n1")).toBeNull();
    expect(hold(state, "a", 0, true)).toBeNull();
  });

  it("los dados guardados no cambian al volver a tirar", () => {
    let state = must(roll(game(), "a", dice(5, 5, 2, 3, 5)));
    state = must(hold(state, "a", 0, true));
    state = must(hold(state, "a", 1, true));
    state = must(hold(state, "a", 4, true));
    expect(hold(state, "b", 2, true)).toBeNull();
    expect(hold(state, "a", 7, true)).toBeNull();
    expect(hold(state, "a", 0, true)).toBe(state);
    state = must(roll(state, "a", dice(6, 6)));
    expect(state.dice).toEqual([5, 5, 6, 6, 5]);
    state = must(hold(state, "a", 0, false));
    expect(state.held).toEqual([false, true, false, false, true]);
  });

  it("con los cinco guardados no se tira, y después del tercer tiro no se guarda", () => {
    let state = must(roll(game(), "a", dice(5)));
    for (let i = 0; i < 5; i++) state = must(hold(state, "a", i, true));
    expect(roll(state, "a", dice(1))).toBeNull();
    state = must(hold(state, "a", 0, false));
    state = must(roll(state, "a", dice(1)));
    state = must(roll(state, "a", dice(2)));
    expect(hold(state, "a", 0, true)).toBeNull();
  });

  it("anotar pasa el turno, limpia los dados guardados y deja registro", () => {
    let state = must(roll(game(), "a", dice(2, 2, 5, 5, 5)));
    expect(scoreOptions(state).find((o) => o.category === "full")?.points).toBe(35);
    state = must(hold(state, "a", 0, true));
    state = must(score(state, "a", "full"));
    expect(state.sheets.a).toEqual({ full: 35 });
    expect(state.last).toEqual({
      player: "a",
      category: "full",
      points: 35,
      servida: true,
      dice: [2, 2, 5, 5, 5],
    });
    expect(currentPlayer(state).id).toBe("b");
    expect(state.rolls).toBe(0);
    expect(state.held).toEqual([false, false, false, false, false]);
    expect(score(state, "a", "n1")).toBeNull();
  });

  it("servida solo cuenta en el primer tiro", () => {
    let state = must(roll(game(), "a", dice(1, 1, 1, 1, 1)));
    state = must(roll(state, "a", dice(2, 2, 5, 5, 5)));
    state = must(score(state, "a", "full"));
    expect(state.sheets.a).toEqual({ full: 30 });
    expect(state.last?.servida).toBe(false);
  });

  it("una categoría se anota una sola vez y se puede tachar con 0", () => {
    let state = must(roll(game(1), "a", dice(1, 2, 3, 4, 6)));
    state = must(score(state, "a", "generala"));
    expect(state.sheets.a).toEqual({ generala: 0 });
    state = must(roll(state, "a", dice(6)));
    expect(score(state, "a", "generala")).toBeNull();
    expect(scoreOptions(state).some((o) => o.category === "generala")).toBe(false);
    // Con la generala tachada, la doble no vale.
    expect(scoreOptions(state).find((o) => o.category === "doble")?.points).toBe(0);
  });

  it("generala y después doble generala", () => {
    let state = must(roll(game(1), "a", dice(4)));
    state = must(score(state, "a", "generala"));
    expect(state.sheets.a?.generala).toBe(50);
    state = must(roll(state, "a", dice(2)));
    state = must(score(state, "a", "doble"));
    expect(state.sheets.a?.doble).toBe(100);
  });
});

describe("Generala: final", () => {
  it("la generala servida no corta la partida por defecto", () => {
    let state = must(roll(game(), "a", dice(4)));
    state = must(score(state, "a", "generala"));
    expect(state.phase).toBe("turn");
    expect(state.servidaWinner).toBeNull();
    expect(state.last?.servida).toBe(true);
  });

  it("con la opción prendida, la generala servida gana en el acto", () => {
    let state = game(2, { servidaWins: true });
    state = must(score(must(roll(state, "a", dice(1, 2, 3, 4, 6))), "a", "n6"));
    state = must(score(must(roll(state, "b", dice(3))), "b", "generala"));
    expect(state.phase).toBe("over");
    expect(state.servidaWinner).toBe("b");
    expect(standings(state)[0]).toMatchObject({ id: "b", place: 1 });
    expect(roll(state, "a", dice(1))).toBeNull();
  });

  it("con la opción prendida, una generala en el segundo tiro no corta", () => {
    let state = game(2, { servidaWins: true });
    state = must(roll(state, "a", dice(1, 2, 3, 4, 6)));
    state = must(roll(state, "a", dice(3)));
    state = must(score(state, "a", "generala"));
    expect(state.phase).toBe("turn");
  });

  it("termina cuando todas las planillas están llenas", () => {
    const random = seededRandom(11);
    let state = game(3);
    let steps = 0;
    while (state.phase !== "over") {
      expect(++steps).toBeLessThan(500);
      const id = currentPlayer(state).id;
      state = must(roll(state, id, random));
      state = must(score(state, id, autoCategory(state)!));
      expect(GeneralaStateSchema.safeParse(state).success).toBe(true);
    }
    expect(steps).toBe(3 * CATEGORIES.length);
    for (const player of state.players)
      expect(openCategories(state.sheets[player.id]!)).toEqual([]);
    const table = standings(state);
    expect(table.map((row) => row.total)).toEqual(
      [...table.map((row) => row.total)].sort((x, y) => y - x),
    );
    expect(table[0]!.place).toBe(1);
  });

  it("los empates comparten puesto", () => {
    const state: GeneralaState = {
      ...game(3),
      sheets: { a: { n6: 12 }, b: { n6: 12 }, c: { n1: 1 } },
    };
    expect(standings(finishNow(state))).toEqual([
      { id: "a", total: 12, place: 1 },
      { id: "b", total: 12, place: 1 },
      { id: "c", total: 1, place: 3 },
    ]);
    expect(finishNow(state).phase).toBe("over");
  });
});

describe("Generala: vistas, entradas y ayudas", () => {
  it("la vista privada trae las opciones solo de quien juega", () => {
    const state = must(roll(game(), "a", dice(2, 2, 5, 5, 5)));
    expect(privateView(state, "b").options).toEqual([]);
    const mine = privateView(state, "a");
    expect(mine.options).toHaveLength(CATEGORIES.length);
    expect(mine.options.find((o) => o.category === "n5")?.points).toBe(15);
    expect(GeneralaPrivateViewSchema.safeParse(mine).success).toBe(true);
    const view = publicView(state, true);
    expect(view).toMatchObject({ turn: "a", rolls: 1, locked: true, dice: [2, 2, 5, 5, 5] });
    expect(GeneralaPublicViewSchema.safeParse(view).success).toBe(true);
  });

  it("autoCategory elige lo que más suma y, si nada suma, tacha lo que menos duele", () => {
    const state = must(roll(game(), "a", dice(2, 2, 5, 5, 5)));
    expect(autoCategory(state)).toBe("full");
    const blocked: GeneralaState = {
      ...must(roll(game(), "a", dice(2, 2, 3, 3, 4))),
      sheets: { a: { n2: 4, n3: 6, n4: 4 }, b: {} },
    };
    expect(autoCategory(blocked)).toBe("n1");
    expect(autoCategory(game())).toBeNull();
  });

  it("descarta entradas mal formadas o fuera de turno", () => {
    const state = game();
    const random = dice(3);
    for (const bad of [
      null,
      "roll",
      {},
      { t: "x" },
      { t: "hold", index: 9, held: true },
      { t: "hold", index: 0 },
      { t: "score", category: "chance" },
    ]) {
      expect(applyInput(state, "a", bad, random)).toBeNull();
    }
    expect(applyInput(state, "b", { t: "roll" }, random)).toBeNull();
    let next = must(applyInput(state, "a", { t: "roll" }, random));
    next = must(applyInput(next, "a", { t: "hold", index: 2, held: true }, random));
    expect(next.held[2]).toBe(true);
    next = must(applyInput(next, "a", { t: "score", category: "generala" }, random));
    expect(next.sheets.a?.generala).toBe(50);
  });
});
