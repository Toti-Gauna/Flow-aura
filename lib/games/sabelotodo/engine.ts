import { z } from "zod";

import { shuffle, type Random } from "@/lib/games/random";
import type { Locale } from "@/lib/i18n/locales";

import { QUESTIONS, type Category } from "./bank";

/**
 * Sabelotodo: motor de reglas puro del quiz del living. La pantalla grande guarda el
 * `QuizState` (con la respuesta correcta), aplica las respuestas de los celulares con `answer`
 * y avanza con `advance`. `publicView` y `privateView` NUNCA incluyen cuál es la correcta
 * antes de la fase `reveal`.
 */
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const COUNTS = [10, 15, 20] as const;
export type QuestionCount = (typeof COUNTS)[number];
export const isQuestionCount = (value: unknown): value is QuestionCount =>
  (COUNTS as readonly unknown[]).includes(value);

export const READY_MS = 4000;
export const QUESTION_MS = 20_000;
export const REVEAL_MS = 9000;
/** Puntos por acertar, más hasta `SPEED_POINTS` según lo rápido. */
export const BASE_POINTS = 500;
export const SPEED_POINTS = 500;
/** Racha: +100 por cada acierto seguido después del primero, hasta +500. */
export const STREAK_STEP = 100;
export const STREAK_MAX = 500;

export type QuizPhase = "ready" | "question" | "reveal" | "final";

export interface QuizPlayer {
  id: string;
  name: string;
  color: string;
  score: number;
  streak: number;
}

export interface Pick {
  /** Índice en `QUESTIONS`. */
  q: number;
  /** `order[i]` = qué opción original va en el lugar `i` (la 0 es la correcta). */
  order: number[];
}

export interface Answer {
  choice: number;
  at: number;
}

export interface QuizState {
  v: 1;
  players: QuizPlayer[];
  picks: Pick[];
  index: number;
  phase: QuizPhase;
  /** Cuándo se abrieron las opciones de la pregunta actual (ms). */
  openedAt: number;
  deadline: number;
  answers: Record<string, Answer>;
  /** Puntos que sumó cada quien en la pregunta revelada. */
  gains: Record<string, number>;
  /** Puesto de cada quien antes de la pregunta revelada. */
  before: Record<string, number>;
  category: Category | "todas";
}

export interface Ctx {
  random: Random;
  now: number;
}

/** Lo que puede mandar un celular (entrada no confiable). */
export const QuizInput = z.object({
  t: z.literal("answer"),
  /** Número de pregunta para la que vale (una respuesta atrasada no cuenta para la siguiente). */
  i: z.number().int().min(0).max(99),
  choice: z.number().int().min(0).max(3),
});
export type QuizInput = z.infer<typeof QuizInput>;

type Seat = { id: string; name: string; color: string };

export function createQuiz(
  seats: readonly Seat[],
  options: { count: number; category: Category | "todas" },
  ctx: Ctx,
): QuizState {
  const pool = QUESTIONS.flatMap((question, index) =>
    options.category === "todas" || question.category === options.category ? [index] : [],
  );
  // `shuffle` sin repetir: cada pregunta sale a lo sumo una vez por partida.
  const picks = shuffle(pool, ctx.random)
    .slice(0, Math.max(1, options.count))
    .map((q) => ({ q, order: shuffle([0, 1, 2, 3], ctx.random) }));
  return {
    v: 1,
    players: seats
      .slice(0, MAX_PLAYERS)
      .map((seat) => ({ id: seat.id, name: seat.name, color: seat.color, score: 0, streak: 0 })),
    picks,
    index: 0,
    phase: "ready",
    openedAt: 0,
    deadline: ctx.now + READY_MS,
    answers: {},
    gains: {},
    before: {},
    category: options.category,
  };
}

export function isQuizState(value: unknown): value is QuizState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<QuizState>;
  return (
    state.v === 1 &&
    Array.isArray(state.players) &&
    Array.isArray(state.picks) &&
    typeof state.index === "number" &&
    typeof state.phase === "string"
  );
}

/** Alguien que llegó tarde entra con cero puntos (no en medio de una pregunta abierta). */
export function addPlayer(state: QuizState, seat: Seat): QuizState {
  if (state.phase === "final" || state.players.length >= MAX_PLAYERS) return state;
  if (state.players.some((player) => player.id === seat.id)) return state;
  return {
    ...state,
    players: [
      ...state.players,
      { id: seat.id, name: seat.name, color: seat.color, score: 0, streak: 0 },
    ],
  };
}

/** Lugar (0–3) donde quedó la respuesta correcta de la pregunta actual. Solo para la pantalla. */
export const correctChoice = (state: QuizState): number =>
  state.picks[state.index]?.order.indexOf(0) ?? -1;

export const isDouble = (state: QuizState): boolean =>
  state.picks.length > 1 && state.index === state.picks.length - 1;

/** Puntos de una respuesta correcta dada a `elapsed` ms de abiertas las opciones. */
export function pointsFor(elapsed: number, streak: number, double: boolean): number {
  const left = Math.min(1, Math.max(0, 1 - elapsed / QUESTION_MS));
  const speed = Math.round(SPEED_POINTS * left);
  const bonus = Math.min(STREAK_MAX, STREAK_STEP * Math.max(0, streak - 1));
  return (BASE_POINTS + speed + bonus) * (double ? 2 : 1);
}

/** Puestos (1 = primero); los empates comparten puesto. */
export function ranks(players: readonly QuizPlayer[]): Record<string, number> {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const out: Record<string, number> = {};
  sorted.forEach((player, index) => {
    const above = sorted[index - 1];
    out[player.id] = above && above.score === player.score ? out[above.id]! : index + 1;
  });
  return out;
}

function reveal(state: QuizState, ctx: Ctx): QuizState {
  const correct = correctChoice(state);
  const double = isDouble(state);
  const gains: Record<string, number> = {};
  const players = state.players.map((player) => {
    const answer = state.answers[player.id];
    if (!answer || answer.choice !== correct) {
      gains[player.id] = 0;
      return { ...player, streak: 0 };
    }
    const streak = player.streak + 1;
    const gain = pointsFor(answer.at - state.openedAt, streak, double);
    gains[player.id] = gain;
    return { ...player, streak, score: player.score + gain };
  });
  return {
    ...state,
    players,
    gains,
    before: ranks(state.players),
    phase: "reveal",
    deadline: ctx.now + REVEAL_MS,
  };
}

/**
 * Una respuesta de un celular. Cuenta solo la primera de cada jugador, con las opciones
 * abiertas y antes de que venza el reloj; cualquier otra cosa devuelve el mismo estado.
 */
export function answer(state: QuizState, playerId: string, input: QuizInput, ctx: Ctx): QuizState {
  if (state.phase !== "question" || input.i !== state.index) return state;
  if (ctx.now > state.deadline) return state;
  if (!state.players.some((player) => player.id === playerId)) return state;
  if (state.answers[playerId]) return state;
  const next: QuizState = {
    ...state,
    answers: { ...state.answers, [playerId]: { choice: input.choice, at: ctx.now } },
  };
  // Contestaron todos: no hace falta esperar al reloj.
  return next.players.every((player) => next.answers[player.id]) ? reveal(next, ctx) : next;
}

/**
 * Pasa a la fase siguiente cuando vence el reloj (o ya, con `force`: el botón "Siguiente" de
 * la pantalla).
 */
export function advance(state: QuizState, ctx: Ctx, force = false): QuizState {
  if (state.phase === "final" || (!force && ctx.now < state.deadline)) return state;
  if (state.phase === "ready") {
    return { ...state, phase: "question", openedAt: ctx.now, deadline: ctx.now + QUESTION_MS };
  }
  if (state.phase === "question") return reveal(state, ctx);
  if (state.index + 1 >= state.picks.length) return { ...state, phase: "final", deadline: 0 };
  return {
    ...state,
    index: state.index + 1,
    phase: "ready",
    answers: {},
    gains: {},
    deadline: ctx.now + READY_MS,
  };
}

export interface BoardRow {
  id: string;
  name: string;
  color: string;
  score: number;
  rank: number;
  /** Solo en `reveal` y `final`. */
  gain?: number;
  before?: number;
  streak?: number;
}

export interface QuizPublicView {
  g: "sabelotodo";
  phase: QuizPhase;
  index: number;
  total: number;
  double: boolean;
  category: Category;
  question: string;
  /** Vacío mientras se lee la pregunta (`ready`). */
  options: string[];
  deadline: number;
  at: number;
  /** Quiénes ya contestaron (no qué). */
  answered: string[];
  /** Jugadores ordenados por puntaje. */
  board: BoardRow[];
  /** Solo desde `reveal`: la opción correcta y cuántos eligieron cada una. */
  reveal: { correct: number; counts: number[] } | null;
}

/** Lo que ven todos. La respuesta correcta aparece recién en `reveal`. */
export function publicView(state: QuizState, locale: Locale, now: number): QuizPublicView {
  const pick = state.picks[state.index]!;
  const question = QUESTIONS[pick.q]!;
  const text = question.text[locale];
  const shown = state.phase === "reveal" || state.phase === "final";
  const rank = ranks(state.players);
  const board = [...state.players]
    .sort((a, b) => b.score - a.score)
    .map((player): BoardRow => {
      const row: BoardRow = {
        id: player.id,
        name: player.name,
        color: player.color,
        score: player.score,
        rank: rank[player.id]!,
      };
      if (!shown) return row;
      return {
        ...row,
        gain: state.gains[player.id] ?? 0,
        before: state.before[player.id] ?? row.rank,
        streak: player.streak,
      };
    });
  const counts = [0, 0, 0, 0];
  if (shown) {
    for (const given of Object.values(state.answers)) counts[given.choice]! += 1;
  }
  return {
    g: "sabelotodo",
    phase: state.phase,
    index: state.index,
    total: state.picks.length,
    double: isDouble(state),
    category: question.category,
    question: text[0],
    options: state.phase === "ready" ? [] : pick.order.map((original) => text[original + 1]!),
    deadline: state.deadline,
    at: now,
    answered: Object.keys(state.answers),
    board,
    reveal: shown ? { correct: correctChoice(state), counts } : null,
  };
}

export interface QuizPrivateView {
  /** Soy parte de la partida. */
  playing: boolean;
  /** Para qué pregunta vale esta vista. */
  index: number;
  /** Lo que elegí (queda fijo: solo cuenta la primera). */
  choice: number | null;
  /** Solo desde `reveal`. */
  result: { correct: boolean; gain: number; streak: number } | null;
}

/** Lo que ve un jugador en su celular. */
export function privateView(state: QuizState, playerId: string): QuizPrivateView {
  const player = state.players.find((candidate) => candidate.id === playerId);
  const given = state.answers[playerId];
  const shown = state.phase === "reveal" || state.phase === "final";
  return {
    playing: !!player,
    index: state.index,
    choice: given ? given.choice : null,
    result:
      shown && player
        ? {
            correct: !!given && given.choice === correctChoice(state),
            gain: state.gains[playerId] ?? 0,
            streak: player.streak,
          }
        : null,
  };
}
