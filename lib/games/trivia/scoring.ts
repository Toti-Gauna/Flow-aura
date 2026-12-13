import type { TriviaQuestion } from "./questions";

/**
 * Trivia: reglas de puntaje y estado de una partida. Lógica pura: el reloj lo lleva la
 * pantalla y acá entra cuánto tiempo quedaba al responder.
 */

/** Tiempo por pregunta. */
export const QUESTION_MS = 15_000;
/** Puntos por acertar. */
export const BASE_POINTS = 100;
/** Extra por rapidez: completo si se responde al instante, cero al filo. */
export const MAX_SPEED_POINTS = 100;
/** Extra por racha: por cada acierto seguido después del primero, con tope. */
export const STREAK_STEP = 25;
export const MAX_STREAK_POINTS = 100;

export const speedPoints = (remainingMs: number): number =>
  Math.round(MAX_SPEED_POINTS * Math.min(1, Math.max(0, remainingMs / QUESTION_MS)));

/** `streak`: aciertos seguidos contando el actual (1 = sin extra). */
export const streakPoints = (streak: number): number =>
  Math.min(MAX_STREAK_POINTS, Math.max(0, streak - 1) * STREAK_STEP);

export interface TriviaAnswer {
  /** Opción elegida; `null` si se acabó el tiempo. */
  choice: number | null;
  correct: boolean;
  points: number;
  /** Desglose de los puntos (para el repaso). */
  speed: number;
  streakBonus: number;
  remainingMs: number;
}

export type TriviaStatus = "playing" | "finished";

export interface TriviaState {
  questions: readonly TriviaQuestion[];
  /** Una respuesta por pregunta ya contestada. */
  answers: readonly TriviaAnswer[];
  score: number;
  /** Aciertos seguidos ahora mismo. */
  streak: number;
  bestStreak: number;
  status: TriviaStatus;
}

export function startTrivia(questions: readonly TriviaQuestion[]): TriviaState {
  return {
    questions,
    answers: [],
    score: 0,
    streak: 0,
    bestStreak: 0,
    status: questions.length > 0 ? "playing" : "finished",
  };
}

/** La pregunta en juego (la primera sin responder). */
export const currentQuestion = (state: TriviaState): TriviaQuestion | undefined =>
  state.status === "playing" ? state.questions[state.answers.length] : undefined;

export const correctCount = (state: TriviaState): number =>
  state.answers.filter((answer) => answer.correct).length;

/**
 * Responde la pregunta en juego. `choice` es el índice de la opción (o `null` por tiempo) y
 * `remainingMs`, lo que quedaba del reloj. Un índice fuera de rango cuenta como error.
 */
export function answerQuestion(
  state: TriviaState,
  choice: number | null,
  remainingMs: number,
): TriviaState {
  const question = currentQuestion(state);
  if (!question) return state;
  const remaining = Math.min(QUESTION_MS, Math.max(0, remainingMs));
  const correct = choice !== null && choice === question.correct;
  const streak = correct ? state.streak + 1 : 0;
  const speed = correct ? speedPoints(remaining) : 0;
  const streakBonus = correct ? streakPoints(streak) : 0;
  const points = correct ? BASE_POINTS + speed + streakBonus : 0;
  const answers = [
    ...state.answers,
    { choice, correct, points, speed, streakBonus, remainingMs: remaining },
  ];
  return {
    ...state,
    answers,
    score: state.score + points,
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    status: answers.length === state.questions.length ? "finished" : "playing",
  };
}

/** Lo máximo que se puede sacar con `count` preguntas (todas al instante y seguidas). */
export function maxScore(count: number): number {
  let total = 0;
  for (let streak = 1; streak <= count; streak++) {
    total += BASE_POINTS + MAX_SPEED_POINTS + streakPoints(streak);
  }
  return total;
}
