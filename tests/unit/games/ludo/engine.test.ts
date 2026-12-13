import { describe, expect, it } from "vitest";

import { HOME_PROGRESS, YARD } from "@/lib/games/ludo/board";
import {
  LudoPublicViewSchema,
  LudoPrivateViewSchema,
  LudoStateSchema,
  applyInput,
  autoPick,
  capturesAt,
  createLudo,
  currentPlayer,
  destination,
  finishNow,
  move,
  options,
  pass,
  privateView,
  publicView,
  roll,
  stepPath,
  totalProgress,
  type LudoState,
} from "@/lib/games/ludo/engine";
import { seededRandom } from "@/lib/games/random";

const PLAYERS = [
  { id: "a", name: "Ana", color: "#00ddb3" },
  { id: "b", name: "Beto", color: "#ff5c8a" },
  { id: "c", name: "Caro", color: "#ffc23d" },
  { id: "d", name: "Dani", color: "#7b5cff" },
];

/** Un "azar" que saca los valores de dado pedidos, en orden. */
const dice = (...values: number[]) => {
  let index = 0;
  return () => ((values[index++ % values.length] ?? 1) - 1) / 6 + 0.01;
};

const game = (count = 2) => createLudo(PLAYERS.slice(0, count));
const withTokens = (state: LudoState, tokens: Record<string, number[]>): LudoState => ({
  ...state,
  tokens: { ...state.tokens, ...tokens },
});
const must = (state: LudoState | null): LudoState => {
  expect(state).not.toBeNull();
  return state!;
};

describe("Ludo: arranque", () => {
  it("sienta a dos jugadores en esquinas opuestas con sus fichas en casa", () => {
    const state = game(2);
    expect(state.players.map((p) => p.seat)).toEqual([0, 2]);
    expect(state.tokens).toEqual({ a: [-1, -1, -1, -1], b: [-1, -1, -1, -1] });
    expect(state.phase).toBe("roll");
    expect(currentPlayer(state).id).toBe("a");
    expect(LudoStateSchema.safeParse(state).success).toBe(true);
  });

  it("no acepta 1 ni 5 jugadores", () => {
    expect(() => createLudo(PLAYERS.slice(0, 1))).toThrow();
    expect(() => createLudo([...PLAYERS, { id: "e", name: "Eva", color: "#fff" }])).toThrow();
  });
});

describe("Ludo: tirar", () => {
  it("solo tira quien tiene el turno, y solo una vez", () => {
    const state = game();
    expect(roll(state, "b", dice(6))).toBeNull();
    const rolled = must(roll(state, "a", dice(6)));
    expect(rolled.die).toBe(6);
    expect(rolled.phase).toBe("move");
    expect(rolled.rollSeq).toBe(1);
    expect(roll(rolled, "a", dice(6))).toBeNull();
  });

  it("el dado siempre da de 1 a 6, también con azar en los bordes", () => {
    for (const value of [0, 0.999999, 1]) {
      const rolled = must(roll(game(), "a", () => value));
      expect(rolled.die).toBeGreaterThanOrEqual(1);
      expect(rolled.die).toBeLessThanOrEqual(6);
    }
  });

  it("sin un 6 no hay salida: no hay jugadas y el turno pasa", () => {
    const rolled = must(roll(game(), "a", dice(3)));
    expect(rolled.legal).toEqual([]);
    expect(move(rolled, "a", 0)).toBeNull();
    const passed = must(pass(rolled));
    expect(currentPlayer(passed).id).toBe("b");
    expect(passed.phase).toBe("roll");
    expect(passed.last).toEqual({ type: "pass", player: "a", reason: "no-moves" });
  });

  it("no se puede pasar habiendo jugadas", () => {
    const rolled = must(roll(game(), "a", dice(6)));
    expect(rolled.legal).toEqual([0, 1, 2, 3]);
    expect(pass(rolled)).toBeNull();
  });
});

describe("Ludo: mover", () => {
  it("con un 6 la ficha sale a su salida y el jugador tira de nuevo", () => {
    const rolled = must(roll(game(), "a", dice(6)));
    const moved = must(move(rolled, "a", 2));
    expect(moved.tokens.a).toEqual([-1, -1, 0, -1]);
    expect(currentPlayer(moved).id).toBe("a");
    expect(moved.phase).toBe("roll");
    expect(moved.last).toMatchObject({ type: "move", from: YARD, to: 0, again: true });
  });

  it("valida turno, fase y ficha", () => {
    const state = game();
    expect(move(state, "a", 0)).toBeNull();
    const rolled = must(roll(withTokens(state, { a: [5, -1, -1, -1] }), "a", dice(4)));
    expect(rolled.legal).toEqual([0]);
    expect(move(rolled, "b", 0)).toBeNull();
    expect(move(rolled, "a", 1)).toBeNull();
    const moved = must(move(rolled, "a", 0));
    expect(moved.tokens.a![0]).toBe(9);
    expect(currentPlayer(moved).id).toBe("b");
  });

  it("a la meta se llega con el número justo", () => {
    expect(destination(54, 2)).toBe(HOME_PROGRESS);
    expect(destination(54, 3)).toBeNull();
    expect(destination(HOME_PROGRESS, 1)).toBeNull();
    expect(destination(YARD, 5)).toBeNull();
    expect(destination(YARD, 6)).toBe(0);
    const rolled = must(roll(withTokens(game(), { a: [54, 53, -1, -1] }), "a", dice(3)));
    expect(rolled.legal).toEqual([1]);
  });

  it("llegar a la meta da otro tiro", () => {
    const rolled = must(roll(withTokens(game(), { a: [54, 10, -1, -1] }), "a", dice(2)));
    const moved = must(move(rolled, "a", 0));
    expect(moved.tokens.a![0]).toBe(HOME_PROGRESS);
    expect(currentPlayer(moved).id).toBe("a");
    expect(moved.last).toMatchObject({ again: true });
  });

  it("el tercer 6 seguido pierde el turno sin mover", () => {
    let state = game();
    state = must(move(must(roll(state, "a", dice(6))), "a", 0));
    state = must(move(must(roll(state, "a", dice(6))), "a", 0));
    expect(state.sixes).toBe(2);
    const third = must(roll(state, "a", dice(6)));
    expect(third.legal).toEqual([]);
    expect(publicView(third).forfeit).toBe(true);
    const passed = must(pass(third));
    expect(passed.last).toEqual({ type: "pass", player: "a", reason: "three-sixes" });
    expect(currentPlayer(passed).id).toBe("b");
    expect(passed.sixes).toBe(0);
    expect(passed.tokens.a).toEqual([6, -1, -1, -1]);
  });

  it("un 6 sin jugada posible igual da otro tiro", () => {
    const rolled = must(roll(withTokens(game(), { a: [55, 56, 56, 56] }), "a", dice(6)));
    expect(rolled.legal).toEqual([]);
    const passed = must(pass(rolled));
    expect(currentPlayer(passed).id).toBe("a");
  });
});

describe("Ludo: capturas, seguros y bloqueos", () => {
  // Con dos jugadores, "b" está en el asiento 2: su avance p cae en la casilla (26 + p) % 52.
  it("caer sobre una ficha rival sola la manda a su casa y da otro tiro", () => {
    // "a" en 27 → casilla 27; "b" en 4 → casilla 30. Con un 3, "a" cae en 30.
    const state = withTokens(game(), { a: [27, -1, -1, -1], b: [4, -1, -1, -1] });
    const moved = must(move(must(roll(state, "a", dice(3))), "a", 0));
    expect(moved.tokens.b).toEqual([-1, -1, -1, -1]);
    expect(moved.tokens.a![0]).toBe(30);
    expect(moved.last).toMatchObject({ captured: [{ player: "b", token: 0 }], again: true });
    expect(currentPlayer(moved).id).toBe("a");
  });

  it("en una estrella o en una salida no se captura", () => {
    // Casilla 34 es estrella: "b" con avance 8.
    const star = withTokens(game(), { a: [31, -1, -1, -1], b: [8, -1, -1, -1] });
    const onStar = must(move(must(roll(star, "a", dice(3))), "a", 0));
    expect(onStar.tokens.b![0]).toBe(8);
    expect(currentPlayer(onStar).id).toBe("b");
    // Casilla 26 es la salida de "b".
    const start = withTokens(game(), { a: [24, -1, -1, -1], b: [0, -1, -1, -1] });
    const onStart = must(move(must(roll(start, "a", dice(2))), "a", 0));
    expect(onStart.tokens.b![0]).toBe(0);
  });

  it("dos fichas del mismo color forman un bloqueo que no se captura", () => {
    const state = withTokens(game(), { a: [27, -1, -1, -1], b: [4, 4, -1, -1] });
    const moved = must(move(must(roll(state, "a", dice(3))), "a", 0));
    expect(moved.tokens.b).toEqual([4, 4, -1, -1]);
    expect(moved.tokens.a![0]).toBe(30);
    expect(moved.last).toMatchObject({ captured: [] });
  });

  it("el bloqueo no corta el paso", () => {
    const state = withTokens(game(), { a: [27, -1, -1, -1], b: [4, 4, -1, -1] });
    const moved = must(move(must(roll(state, "a", dice(5))), "a", 0));
    expect(moved.tokens.a![0]).toBe(32);
  });

  it("captura fichas solas de dos rivales distintos en la misma casilla", () => {
    // Cuatro jugadores: asientos 0,1,2,3. Casilla 30: b (asiento 1) con 17, c (asiento 2) con 4.
    const state = withTokens(game(4), {
      a: [27, -1, -1, -1],
      b: [17, -1, -1, -1],
      c: [4, -1, -1, -1],
    });
    expect(capturesAt(state, state.players[0]!, 30)).toEqual([
      { player: "b", token: 0 },
      { player: "c", token: 0 },
    ]);
  });

  it("en el pasillo propio nadie captura", () => {
    const state = withTokens(game(), { a: [52, -1, -1, -1], b: [52, -1, -1, -1] });
    expect(capturesAt(state, state.players[0]!, 52)).toEqual([]);
  });
});

describe("Ludo: final", () => {
  it("con dos jugadores termina cuando uno mete las cuatro", () => {
    const state = withTokens(game(), { a: [55, 56, 56, 56], b: [10, -1, -1, -1] });
    const moved = must(move(must(roll(state, "a", dice(1))), "a", 0));
    expect(moved.phase).toBe("over");
    expect(moved.ranking).toEqual(["a", "b"]);
    expect(roll(moved, "b", dice(1))).toBeNull();
    expect(publicView(moved).players.map((p) => p.place)).toEqual([1, 2]);
  });

  it("con más jugadores sigue por los puestos y saltea a quien ya terminó", () => {
    let state = withTokens(game(3), {
      a: [55, 56, 56, 56],
      b: [55, 56, 56, 56],
      c: [3, -1, -1, -1],
    });
    state = must(move(must(roll(state, "a", dice(1))), "a", 0));
    expect(state.phase).toBe("roll");
    expect(state.ranking).toEqual(["a"]);
    // Aunque llegar da otro tiro, quien terminó ya no juega.
    expect(currentPlayer(state).id).toBe("b");
    state = must(pass(must(roll(state, "b", dice(2)))));
    expect(currentPlayer(state).id).toBe("c");
    state = must(move(must(roll(state, "c", dice(2))), "c", 0));
    expect(currentPlayer(state).id).toBe("b");
    state = must(move(must(roll(state, "b", dice(1))), "b", 0));
    expect(state.phase).toBe("over");
    expect(state.ranking).toEqual(["a", "b", "c"]);
  });

  it("terminar desde la pantalla ordena al resto por avance", () => {
    const state = withTokens(game(3), {
      a: [1, -1, -1, -1],
      b: [56, 56, 30, 2],
      c: [40, -1, -1, -1],
    });
    const over = finishNow(state);
    expect(over.phase).toBe("over");
    expect(over.ranking).toEqual(["b", "c", "a"]);
    expect(totalProgress(state, "a")).toBe(2);
    expect(finishNow(over)).toBe(over);
  });
});

describe("Ludo: vistas, entradas y ayudas", () => {
  it("la vista privada trae las jugadas solo para quien elige", () => {
    const state = withTokens(game(), { a: [27, 10, -1, -1], b: [4, -1, -1, -1] });
    const rolled = must(roll(state, "a", dice(3)));
    expect(privateView(rolled, "b").options).toEqual([]);
    expect(privateView(rolled, "a").options).toEqual([
      { token: 0, from: 27, to: 30, captures: 1, home: false, leaves: false },
      { token: 1, from: 10, to: 13, captures: 0, home: false, leaves: false },
    ]);
    expect(options(state)).toEqual([]);
    expect(LudoPrivateViewSchema.safeParse(privateView(rolled, "a")).success).toBe(true);
    const view = publicView(rolled, true);
    expect(view).toMatchObject({ turn: "a", die: 3, choices: 2, locked: true, forfeit: false });
    expect(LudoPublicViewSchema.safeParse(view).success).toBe(true);
  });

  it("autoPick prefiere capturar, después llegar, después salir", () => {
    const capture = withTokens(game(), { a: [27, 53, -1, -1], b: [4, -1, -1, -1] });
    expect(autoPick(must(roll(capture, "a", dice(3))))).toBe(0);
    const home = withTokens(game(), { a: [20, 53, -1, -1] });
    expect(autoPick(must(roll(home, "a", dice(3))))).toBe(1);
    const leave = withTokens(game(), { a: [20, -1, -1, -1] });
    expect(autoPick(must(roll(leave, "a", dice(6))))).toBe(1);
    expect(autoPick(game())).toBeNull();
  });

  it("stepPath recorre casilla por casilla", () => {
    expect(stepPath(YARD, 0)).toEqual([0]);
    expect(stepPath(3, 6)).toEqual([4, 5, 6]);
  });

  it("descarta entradas mal formadas o fuera de turno", () => {
    const state = game();
    const random = dice(6);
    for (const bad of [
      null,
      3,
      "roll",
      {},
      { t: "nope" },
      { t: "move" },
      { t: "move", token: 9 },
      { t: "move", token: 1.5 },
    ]) {
      expect(applyInput(state, "a", bad, random)).toBeNull();
    }
    expect(applyInput(state, "b", { t: "roll" }, random)).toBeNull();
    expect(applyInput(state, "zzz", { t: "roll" }, random)).toBeNull();
    const rolled = must(applyInput(state, "a", { t: "roll" }, random));
    expect(must(applyInput(rolled, "a", { t: "move", token: 3 }, random)).tokens.a![3]).toBe(0);
  });

  it("una partida entera con semilla termina con todos en el podio y el estado siempre válido", () => {
    for (const [seed, count] of [
      [1, 2],
      [7, 3],
      [42, 4],
    ] as const) {
      const random = seededRandom(seed);
      let state = game(count);
      let turns = 0;
      while (state.phase !== "over") {
        expect(++turns).toBeLessThan(20_000);
        const id = currentPlayer(state).id;
        if (state.phase === "roll") state = must(roll(state, id, random));
        else if (state.legal.length === 0) state = must(pass(state));
        else state = must(move(state, id, autoPick(state)!));
        if (turns % 50 === 0) expect(LudoStateSchema.safeParse(state).success).toBe(true);
      }
      expect([...state.ranking].sort()).toEqual(PLAYERS.slice(0, count).map((p) => p.id));
      const winner = state.ranking[0]!;
      expect(state.tokens[winner]).toEqual([56, 56, 56, 56]);
      expect(LudoStateSchema.safeParse(state).success).toBe(true);
    }
  });
});
