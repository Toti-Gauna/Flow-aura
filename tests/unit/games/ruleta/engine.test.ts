// @vitest-environment node
import { describe, expect, it } from "vitest";

import { seededRandom, type Random } from "@/lib/games/random";
import {
  advance,
  correctChoice,
  createRuleta,
  isRuletaState,
  missing,
  PICK_MS,
  play,
  privateView,
  publicView,
  QUESTION_MS,
  REVEAL_MS,
  RULETA_CATEGORIES,
  RuletaInput,
  SLICE_COUNT,
  SPIN_WAIT_MS,
  SPINNING_MS,
  WILD_SLICE,
  type RuletaState,
} from "@/lib/games/ruleta/engine";
import { QUESTIONS } from "@/lib/games/sabelotodo/bank";

const SEATS = [
  { id: "ana", name: "Ana", color: "#00ddb3" },
  { id: "beto", name: "Beto", color: "#ff5c8a" },
  { id: "caro", name: "Caro", color: "#ffc23d" },
];
const at = (now: number, random: Random = seededRandom(5)) => ({ random, now });
/** Azar que primero devuelve la casilla pedida de la ruleta. */
const landing = (slice: number): Random => {
  const rest = seededRandom(11);
  let first = true;
  return () => {
    if (!first) return rest();
    first = false;
    return (slice + 0.5) / SLICE_COUNT;
  };
};
const game = (goal: 3 | 6 = 6) => createRuleta(SEATS, goal, at(0));
const wrong = (state: RuletaState) => (correctChoice(state) + 1) % 4;

/** Gira, deja frenar la ruleta en `slice` y devuelve el estado siguiente. */
function spinTo(state: RuletaState, slice: number, now = 1000): RuletaState {
  const id = state.players[state.current]!.id;
  const spinning = play(state, id, { t: "spin" }, at(now, landing(slice)));
  expect(spinning.phase).toBe("spinning");
  expect(spinning.slice).toBe(slice);
  return advance(spinning, at(spinning.deadline));
}
/** Responde y pasa el revelado. */
function answerAndSettle(state: RuletaState, choice: number): RuletaState {
  const id = state.players[state.current]!.id;
  const revealed = play(state, id, { t: "answer", choice }, at(state.deadline - 1000));
  expect(revealed.phase).toBe("reveal");
  return advance(revealed, at(revealed.deadline));
}

describe("Ruleta del Saber · turnos", () => {
  it("arranca el primero, esperando el giro", () => {
    const state = game();
    expect(state).toMatchObject({ current: 0, phase: "spin", goal: 6, streak: 0 });
    expect(state.deadline).toBe(SPIN_WAIT_MS);
    expect(RULETA_CATEGORIES).toHaveLength(6);
    expect(SLICE_COUNT).toBe(7);
    expect(isRuletaState(JSON.parse(JSON.stringify(state)))).toBe(true);
    expect(isRuletaState({ v: 1 })).toBe(false);
  });

  it("solo gira quien tiene el turno, y una sola vez", () => {
    const state = game();
    expect(play(state, "beto", { t: "spin" }, at(10))).toBe(state);
    expect(play(state, "nadie", { t: "spin" }, at(10))).toBe(state);
    const spinning = play(state, "ana", { t: "spin" }, at(10));
    expect(spinning.spins).toBe(1);
    expect(spinning.deadline).toBe(10 + SPINNING_MS);
    expect(play(spinning, "ana", { t: "spin" }, at(20))).toBe(spinning);
    expect(advance(spinning, at(spinning.deadline - 1))).toBe(spinning);
  });

  it("al frenar en una categoría, pregunta de esa categoría con 20 s", () => {
    for (let slice = 0; slice < WILD_SLICE; slice++) {
      const state = spinTo(game(), slice);
      expect(state.phase).toBe("question");
      expect(state.category).toBe(slice);
      expect(state.forBadge).toBe(false);
      expect(QUESTIONS[state.q]!.category).toBe(RULETA_CATEGORIES[slice]);
      expect(state.deadline).toBe(1000 + SPINNING_MS + QUESTION_MS);
      expect([...state.order].sort()).toEqual([0, 1, 2, 3]);
    }
  });

  it("si acierta sigue girando; si falla o no contesta, pasa el turno", () => {
    const asked = spinTo(game(), 2);
    const right = answerAndSettle(asked, correctChoice(asked));
    expect(right).toMatchObject({ phase: "spin", current: 0, streak: 1 });
    const missed = answerAndSettle(asked, wrong(asked));
    expect(missed).toMatchObject({ phase: "spin", current: 1, streak: 0 });
    const timedOut = advance(advance(asked, at(asked.deadline)), at(asked.deadline + REVEAL_MS));
    expect(timedOut).toMatchObject({ phase: "spin", current: 1, streak: 0 });
    // El último le pasa el turno al primero.
    const last = { ...asked, current: 2 };
    expect(answerAndSettle(last, wrong(last)).current).toBe(0);
  });

  it("solo responde quien juega, una vez y antes de que venza el reloj", () => {
    const asked = spinTo(game(), 1);
    expect(play(asked, "beto", { t: "answer", choice: 0 }, at(asked.deadline - 5))).toBe(asked);
    expect(play(asked, "ana", { t: "answer", choice: 0 }, at(asked.deadline + 1))).toBe(asked);
    const revealed = play(asked, "ana", { t: "answer", choice: 2 }, at(asked.deadline - 5));
    expect(revealed.choice).toBe(2);
    expect(play(revealed, "ana", { t: "answer", choice: 1 }, at(asked.deadline - 4))).toBe(
      revealed,
    );
    expect(play(asked, "ana", { t: "pick", category: 0 }, at(1))).toBe(asked);
  });
});

describe("Ruleta del Saber · insignias", () => {
  it("tres aciertos seguidos dan derecho a elegir categoría y jugar por la insignia", () => {
    let state = game();
    for (let i = 0; i < 3; i++) {
      state = spinTo(state, i, 100_000 * (i + 1));
      state = answerAndSettle(state, correctChoice(state));
    }
    expect(state).toMatchObject({ phase: "pick", current: 0, streak: 0 });
    expect(state.deadline - PICK_MS).toBeGreaterThan(0);
    expect(play(state, "beto", { t: "pick", category: 4 }, at(1))).toBe(state);
    state = play(state, "ana", { t: "pick", category: 4 }, at(900_000));
    expect(state).toMatchObject({ phase: "question", category: 4, forBadge: true });
    const won = answerAndSettle(state, correctChoice(state));
    expect(won.players[0]!.badges).toEqual([4]);
    expect(won).toMatchObject({ phase: "spin", current: 0, streak: 0 });
    const lost = answerAndSettle(state, wrong(state));
    expect(lost.players[0]!.badges).toEqual([]);
    expect(lost.current).toBe(1);
  });

  it("el Comodín deja elegir categoría y jugar por la insignia", () => {
    const state = spinTo(game(), WILD_SLICE);
    expect(state.phase).toBe("pick");
    expect(privateView(state, "ana").picks).toEqual([0, 1, 2, 3, 4, 5]);
    // Si no elige, juega por la primera que le falta.
    const auto = advance(state, at(state.deadline));
    expect(auto).toMatchObject({ phase: "question", category: 0, forBadge: true });
  });

  it("no se puede jugar por una insignia que ya se tiene; con una sola por ganar no hay elección", () => {
    const some = { ...game(), players: game().players.map((p) => ({ ...p, badges: [0, 1] })) };
    const picking = spinTo(some, WILD_SLICE);
    expect(missing(picking.players[0]!)).toEqual([2, 3, 4, 5]);
    expect(play(picking, "ana", { t: "pick", category: 1 }, at(1))).toBe(picking);
    const almost = {
      ...game(),
      players: game().players.map((p) => ({ ...p, badges: [0, 1, 2, 3, 4] })),
    };
    expect(spinTo(almost, WILD_SLICE)).toMatchObject({
      phase: "question",
      category: 5,
      forBadge: true,
    });
  });

  it("gana quien junta las insignias de la meta (6, o 3 en partida corta)", () => {
    for (const goal of [3, 6] as const) {
      const base = game(goal);
      const state = {
        ...base,
        players: base.players.map((p, i) =>
          i === 0 ? { ...p, badges: Array.from({ length: goal - 1 }, (_, c) => c) } : p,
        ),
      };
      let asked = spinTo(state, WILD_SLICE);
      if (asked.phase === "pick") asked = play(asked, "ana", { t: "pick", category: 5 }, at(1));
      const over = answerAndSettle(asked, correctChoice(asked));
      expect(over.phase).toBe("over");
      expect(over.players[0]!.badges).toHaveLength(goal);
      expect(advance(over, at(1e12), true)).toBe(over);
      expect(play(over, "ana", { t: "spin" }, at(1e12))).toBe(over);
    }
  });
});

describe("Ruleta del Saber · preguntas, relojes y vistas", () => {
  it("no repite preguntas mientras queden en la categoría", () => {
    let state = game();
    const seen = new Set<number>();
    for (let i = 0; i < 20; i++) {
      state = spinTo({ ...state, phase: "spin", streak: 0 }, 3, 1000 * i);
      expect(seen.has(state.q)).toBe(false);
      seen.add(state.q);
    }
    // Agotada la categoría, vuelve a preguntar (otra distinta de la última).
    const last = state.q;
    for (let i = 0; i < 3; i++) state = spinTo({ ...state, phase: "spin" }, 3, 50_000 + i);
    expect(QUESTIONS[state.q]!.category).toBe("deportes");
    expect(state.q === last && state.used.length === 1).toBe(false);
  });

  it("un celular dormido no frena la partida", () => {
    let state = game();
    const random = seededRandom(3);
    let now = 0;
    const phases = new Set<string>();
    for (let i = 0; i < 400; i++) {
      now = state.deadline;
      state = advance(state, { random, now });
      phases.add(state.phase);
    }
    // Nadie contesta: el turno va rotando y nadie gana insignias.
    expect(phases).toEqual(new Set(["spin", "spinning", "pick", "question", "reveal"]));
    expect(state.players.every((p) => p.badges.length === 0)).toBe(true);
  });

  it("la respuesta correcta no viaja antes de revelar, ni a quien juega ni a quien mira", () => {
    const asked = spinTo(game(), 0);
    const view = publicView(asked, "es", 5);
    expect(view.question).toBe(QUESTIONS[asked.q]!.text.es[0]);
    expect(view.options).toHaveLength(4);
    expect(view.options[correctChoice(asked)]).toBe(QUESTIONS[asked.q]!.text.es[1]);
    expect(view.reveal).toBeNull();
    const json = JSON.stringify(view) + JSON.stringify(privateView(asked, "ana"));
    expect(json).not.toContain("correct");
    expect(json).not.toContain("order");
    // Dos partidas iguales salvo dónde quedó la correcta publican las mismas opciones… mezcladas.
    const twin = { ...asked, order: [...asked.order].reverse() };
    expect([...publicView(twin, "es", 5).options].sort()).toEqual([...view.options].sort());
    expect(privateView(twin, "ana")).toEqual(privateView(asked, "ana"));

    const revealed = play(asked, "ana", { t: "answer", choice: 1 }, at(asked.deadline - 1));
    expect(publicView(revealed, "en", 5).reveal).toEqual({
      correct: correctChoice(asked),
      choice: 1,
    });
    expect(publicView(game(), "es", 0)).toMatchObject({ question: null, options: [] });
    expect(JSON.stringify(view).length).toBeLessThan(3000);
  });

  it("la vista privada dice qué puede hacer cada uno", () => {
    const state = game();
    expect(privateView(state, "ana")).toEqual({
      index: 0,
      canSpin: true,
      picks: [],
      canAnswer: false,
    });
    expect(privateView(state, "beto")).toEqual({
      index: 1,
      canSpin: false,
      picks: [],
      canAnswer: false,
    });
    expect(privateView(state, "x").index).toBe(-1);
    const asked = spinTo(state, 0);
    expect(privateView(asked, "ana").canAnswer).toBe(true);
    expect(privateView(asked, "beto").canAnswer).toBe(false);
  });

  it("el esquema de entradas rechaza basura", () => {
    for (const input of [
      null,
      {},
      { t: "spin!" },
      { t: "pick", category: 6 },
      { t: "answer", choice: 4 },
      { t: "answer", choice: 0.5 },
    ]) {
      expect(RuletaInput.safeParse(input).success).toBe(false);
    }
    expect(RuletaInput.safeParse({ t: "pick", category: 5 }).success).toBe(true);
  });
});
