// @vitest-environment node
import { describe, expect, it } from "vitest";

import { seededRandom } from "@/lib/games/random";
import { CATEGORIES, QUESTIONS } from "@/lib/games/sabelotodo/bank";
import {
  addPlayer,
  advance,
  answer,
  BASE_POINTS,
  correctChoice,
  createQuiz,
  isQuizState,
  pointsFor,
  privateView,
  publicView,
  QUESTION_MS,
  QuizInput,
  ranks,
  READY_MS,
  REVEAL_MS,
  SPEED_POINTS,
  type QuizState,
} from "@/lib/games/sabelotodo/engine";
import { QUESTIONS_EN } from "@/lib/games/sabelotodo/questions.en";
import { QUESTIONS_ES } from "@/lib/games/sabelotodo/questions.es";

const SEATS = [
  { id: "ana", name: "Ana", color: "#00ddb3" },
  { id: "beto", name: "Beto", color: "#ff5c8a" },
  { id: "caro", name: "Caro", color: "#ffc23d" },
];

const quiz = (
  count = 10,
  seed = 1,
  category: Parameters<typeof createQuiz>[1]["category"] = "todas",
) => createQuiz(SEATS, { count, category }, { random: seededRandom(seed), now: 0 });
const at = (now: number) => ({ random: seededRandom(9), now });
/** Abre las opciones de la pregunta actual en `now`. */
const open = (state: QuizState, now = READY_MS) => advance(state, at(now));
const wrong = (state: QuizState) => (correctChoice(state) + 1) % 4;
const pick = (state: QuizState, choice: number) =>
  ({ t: "answer", i: state.index, choice }) as const;

describe("Sabelotodo · banco de preguntas", () => {
  it("tiene al menos 160 preguntas, 20 o más por categoría, iguales en español e inglés", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(160);
    for (const category of CATEGORIES) {
      expect(QUESTIONS_ES[category].length, category).toBeGreaterThanOrEqual(20);
      expect(QUESTIONS_EN[category].length, category).toBe(QUESTIONS_ES[category].length);
    }
    expect(Object.keys(QUESTIONS_EN).sort()).toEqual([...CATEGORIES].sort());
  });

  it("cada pregunta tiene texto y 4 opciones distintas en los dos idiomas", () => {
    for (const question of QUESTIONS) {
      for (const locale of ["es", "en"] as const) {
        const [text, ...options] = question.text[locale];
        expect(text.trim().length, text).toBeGreaterThan(8);
        expect(text.trim().endsWith("?"), text).toBe(true);
        expect(options).toHaveLength(4);
        expect(new Set(options.map((option) => option.trim().toLowerCase())).size, text).toBe(4);
        for (const option of options) expect(option.trim().length, text).toBeGreaterThan(0);
      }
      // Las respuestas numéricas son las mismas en los dos idiomas (no se desfasó ninguna fila).
      const [, es] = question.text.es;
      const [, en] = question.text.en;
      if (/^\d+$/.test(es)) expect(en, question.text.es[0]).toBe(es);
    }
  });

  it("no repite preguntas", () => {
    for (const locale of ["es", "en"] as const) {
      const texts = QUESTIONS.map((question) => question.text[locale][0]);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });
});

describe("Sabelotodo · armado de la partida", () => {
  it("elige la cantidad pedida sin repetir y mezcla las opciones", () => {
    for (const count of [10, 15, 20]) {
      const state = quiz(count, count);
      expect(state.picks).toHaveLength(count);
      expect(new Set(state.picks.map((p) => p.q)).size).toBe(count);
      for (const p of state.picks) expect([...p.order].sort()).toEqual([0, 1, 2, 3]);
    }
    const places = new Set(quiz(20, 5).picks.map((p) => p.order.indexOf(0)));
    expect(places.size).toBeGreaterThan(1);
  });

  it("con la misma semilla arma la misma partida; con otra, otra", () => {
    expect(quiz(10, 4).picks).toEqual(quiz(10, 4).picks);
    expect(quiz(10, 4).picks).not.toEqual(quiz(10, 5).picks);
  });

  it("respeta la categoría elegida", () => {
    for (const category of CATEGORIES) {
      const state = quiz(20, 2, category);
      expect(state.picks).toHaveLength(20);
      for (const p of state.picks) expect(QUESTIONS[p.q]!.category).toBe(category);
    }
  });

  it("arranca mostrando la pregunta sin opciones", () => {
    const state = quiz();
    expect(state.phase).toBe("ready");
    expect(state.deadline).toBe(READY_MS);
    expect(isQuizState(JSON.parse(JSON.stringify(state)))).toBe(true);
    expect(isQuizState({ v: 1 })).toBe(false);
    const view = publicView(state, "es", 0);
    expect(view.options).toEqual([]);
    expect(view.question.length).toBeGreaterThan(0);
    expect(view.total).toBe(10);
  });
});

describe("Sabelotodo · respuestas", () => {
  it("no acepta respuestas antes de abrir las opciones ni después del reloj", () => {
    const ready = quiz();
    expect(answer(ready, "ana", pick(ready, 0), at(100))).toBe(ready);
    const opened = open(ready);
    expect(opened.phase).toBe("question");
    expect(opened.deadline).toBe(READY_MS + QUESTION_MS);
    expect(answer(opened, "ana", pick(opened, 0), at(opened.deadline + 1))).toBe(opened);
    expect(answer(opened, "ana", pick(opened, 0), at(opened.deadline)).answers.ana).toBeDefined();
  });

  it("cuenta solo la primera respuesta de cada jugador", () => {
    const opened = open(quiz());
    const first = answer(opened, "ana", pick(opened, 1), at(5000));
    expect(first.answers.ana).toEqual({ choice: 1, at: 5000 });
    expect(answer(first, "ana", pick(first, 2), at(6000))).toBe(first);
  });

  it("ignora a quien no juega y las respuestas para otra pregunta", () => {
    const opened = open(quiz());
    expect(answer(opened, "fantasma", pick(opened, 0), at(5000))).toBe(opened);
    expect(answer(opened, "ana", { t: "answer", i: 3, choice: 0 }, at(5000))).toBe(opened);
  });

  it("cuando contestan todos, revela sin esperar al reloj", () => {
    let state = open(quiz());
    state = answer(state, "ana", pick(state, 0), at(5000));
    state = answer(state, "beto", pick(state, 1), at(6000));
    expect(state.phase).toBe("question");
    state = answer(state, "caro", pick(state, 2), at(7000));
    expect(state.phase).toBe("reveal");
    expect(state.deadline).toBe(7000 + REVEAL_MS);
  });

  it("el esquema de entradas rechaza basura", () => {
    for (const input of [
      null,
      "a",
      {},
      { t: "answer" },
      { t: "answer", i: 0, choice: 4 },
      { t: "answer", i: -1, choice: 0 },
      { t: "answer", i: 0, choice: 1.5 },
      { t: "reveal", i: 0, choice: 0 },
    ]) {
      expect(QuizInput.safeParse(input).success).toBe(false);
    }
    expect(QuizInput.safeParse({ t: "answer", i: 0, choice: 3 }).success).toBe(true);
  });
});

describe("Sabelotodo · puntaje", () => {
  it("acertar vale 500 más hasta 500 por velocidad", () => {
    expect(pointsFor(0, 1, false)).toBe(BASE_POINTS + SPEED_POINTS);
    expect(pointsFor(QUESTION_MS / 2, 1, false)).toBe(BASE_POINTS + SPEED_POINTS / 2);
    expect(pointsFor(QUESTION_MS, 1, false)).toBe(BASE_POINTS);
    expect(pointsFor(QUESTION_MS * 3, 1, false)).toBe(BASE_POINTS);
    expect(pointsFor(-50, 1, false)).toBe(BASE_POINTS + SPEED_POINTS);
  });

  it("la racha suma 100 por acierto seguido (tope 500) y la última pregunta vale doble", () => {
    expect(pointsFor(QUESTION_MS, 2, false)).toBe(600);
    expect(pointsFor(QUESTION_MS, 4, false)).toBe(800);
    expect(pointsFor(QUESTION_MS, 30, false)).toBe(1000);
    expect(pointsFor(0, 3, true)).toBe(2 * (1000 + 200));
  });

  it("el más rápido suma más; el que erra o no contesta suma cero y corta la racha", () => {
    let state = open(quiz());
    const correct = correctChoice(state);
    state = answer(state, "ana", pick(state, correct), at(READY_MS + 2000));
    state = answer(state, "beto", pick(state, correct), at(READY_MS + 10_000));
    state = advance(state, at(state.deadline));
    expect(state.phase).toBe("reveal");
    const [ana, beto, caro] = state.players;
    expect(ana!.score).toBe(950);
    expect(beto!.score).toBe(750);
    expect(caro!.score).toBe(0);
    expect(state.gains).toEqual({ ana: 950, beto: 750, caro: 0 });
    expect([ana!.streak, beto!.streak, caro!.streak]).toEqual([1, 1, 0]);

    // Segunda pregunta: Ana sigue en racha; Beto erra.
    state = open(advance(state, at(state.deadline)), 100_000 + READY_MS);
    expect(state.index).toBe(1);
    expect(state.answers).toEqual({});
    state = answer(
      state,
      "ana",
      pick(state, correctChoice(state)),
      at(state.openedAt + QUESTION_MS),
    );
    state = answer(state, "beto", pick(state, wrong(state)), at(state.openedAt + 1));
    state = advance(state, at(state.deadline));
    expect(state.players[0]!.score).toBe(950 + 600);
    expect(state.players[0]!.streak).toBe(2);
    expect(state.players[1]!.score).toBe(750);
    expect(state.players[1]!.streak).toBe(0);
    expect(state.before).toEqual({ ana: 1, beto: 2, caro: 3 });
  });

  it("los puestos comparten lugar en los empates", () => {
    const players = [
      { id: "a", name: "A", color: "", score: 500, streak: 0 },
      { id: "b", name: "B", color: "", score: 900, streak: 0 },
      { id: "c", name: "C", color: "", score: 500, streak: 0 },
      { id: "d", name: "D", color: "", score: 0, streak: 0 },
    ];
    expect(ranks(players)).toEqual({ b: 1, a: 2, c: 2, d: 4 });
  });
});

describe("Sabelotodo · fases", () => {
  it("avanza sola con el reloj: leer, responder, revelar… hasta el final; la última vale doble", () => {
    let state = quiz(10);
    let now = 0;
    const phases: string[] = [];
    for (let i = 0; i < 100 && state.phase !== "final"; i++) {
      expect(advance(state, at(state.deadline - 1))).toBe(state);
      now = state.deadline;
      if (state.phase === "question") {
        expect(publicView(state, "es", now).double).toBe(state.index === 9);
        state = answer(state, "ana", pick(state, correctChoice(state)), at(state.openedAt));
      }
      state = advance(state, at(now));
      phases.push(state.phase);
    }
    expect(state.phase).toBe("final");
    expect(phases.filter((phase) => phase === "reveal")).toHaveLength(10);
    expect(advance(state, at(now + 1_000_000), true)).toBe(state);
    // 9 preguntas con racha creciente (tope +500) y la última, doble.
    const streaks = [0, 100, 200, 300, 400, 500, 500, 500, 500];
    const expected = streaks.reduce((sum, bonus) => sum + 1000 + bonus, 0) + 2 * (1000 + 500);
    expect(state.players[0]!.score).toBe(expected);
    expect(publicView(state, "es", now).board[0]).toMatchObject({ id: "ana", rank: 1 });
  });

  it("el botón Siguiente adelanta sin esperar", () => {
    const state = quiz();
    expect(advance(state, at(1), true).phase).toBe("question");
  });

  it("quien llega tarde entra con cero puntos", () => {
    const state = quiz();
    const late = addPlayer(state, { id: "dani", name: "Dani", color: "#fff" });
    expect(late.players).toHaveLength(4);
    expect(late.players[3]).toMatchObject({ id: "dani", score: 0, streak: 0 });
    expect(addPlayer(late, { id: "dani", name: "Dani", color: "#fff" })).toBe(late);
  });
});

describe("Sabelotodo · la respuesta no se filtra", () => {
  /** Dos partidas idénticas salvo dónde quedó la respuesta correcta. */
  const twins = () => {
    const a = open(quiz(10, 3));
    const order = [...a.picks[0]!.order];
    [order[0], order[1]] = [order[1]!, order[0]!];
    const b: QuizState = { ...a, picks: [{ ...a.picks[0]!, order }, ...a.picks.slice(1)] };
    return [a, b] as const;
  };

  it("antes de revelar, las vistas no dicen cuál es la correcta", () => {
    let state = quiz(10, 3);
    for (const phase of ["ready", "question"] as const) {
      if (phase === "question") {
        state = open(state);
        state = answer(state, "ana", pick(state, correctChoice(state)), at(READY_MS + 10));
        state = answer(state, "beto", pick(state, wrong(state)), at(READY_MS + 20));
      }
      expect(state.phase).toBe(phase);
      const view = publicView(state, "es", 0);
      expect(view.reveal).toBeNull();
      const json = JSON.stringify(view);
      expect(json).not.toContain("correct");
      expect(json).not.toContain("order");
      expect(json).not.toContain("gain");
      expect(view.answered).toEqual(phase === "question" ? ["ana", "beto"] : []);
      for (const id of ["ana", "beto", "caro"]) {
        const mine = privateView(state, id);
        expect(mine.result).toBeNull();
        expect(JSON.stringify(mine)).not.toContain("correct");
      }
      // Los puntajes tampoco se mueven hasta revelar.
      expect(view.board.map((row) => row.score)).toEqual([0, 0, 0]);
    }
  });

  it("las opciones se publican en el orden mezclado, no con la correcta primero", () => {
    const [a, b] = twins();
    const va = publicView(a, "es", 0);
    const vb = publicView(b, "es", 0);
    expect([...va.options].sort()).toEqual([...vb.options].sort());
    expect(va.options).not.toEqual(vb.options);
    expect(va.options[correctChoice(a)]).toBe(QUESTIONS[a.picks[0]!.q]!.text.es[1]);
    // Quien eligió lo mismo ve lo mismo en las dos, sea o no la correcta.
    const choice = correctChoice(a);
    const pa = privateView(answer(a, "ana", pick(a, choice), at(READY_MS + 5)), "ana");
    const pb = privateView(answer(b, "ana", pick(b, choice), at(READY_MS + 5)), "ana");
    expect(pa).toEqual(pb);
  });

  it("al revelar, publica la correcta, el conteo por opción y lo que sumó cada uno", () => {
    let state = open(quiz(10, 3));
    const correct = correctChoice(state);
    state = answer(state, "ana", pick(state, correct), at(READY_MS + 10));
    state = answer(state, "beto", pick(state, wrong(state)), at(READY_MS + 20));
    state = advance(state, at(state.deadline));
    const view = publicView(state, "en", 0);
    expect(view.reveal!.correct).toBe(correct);
    expect(view.reveal!.counts[correct]).toBe(1);
    expect(view.reveal!.counts.reduce((a, b) => a + b, 0)).toBe(2);
    expect(view.options[correct]).toBe(QUESTIONS[state.picks[0]!.q]!.text.en[1]);
    expect(view.board[0]).toMatchObject({ id: "ana", rank: 1, before: 1 });
    expect(view.board[0]!.gain).toBeGreaterThan(900);
    expect(privateView(state, "ana").result).toMatchObject({ correct: true, streak: 1 });
    expect(privateView(state, "beto").result).toEqual({ correct: false, gain: 0, streak: 0 });
    expect(privateView(state, "caro")).toMatchObject({ choice: null, result: { correct: false } });
    expect(privateView(state, "fantasma")).toMatchObject({ playing: false, result: null });
    expect(JSON.stringify(view).length).toBeLessThan(4000);
  });
});
