import { z } from "zod";

import { randomInt, shuffle, type Random } from "@/lib/games/random";
import { QUESTIONS, type Category } from "@/lib/games/sabelotodo/bank";
import type { Locale } from "@/lib/i18n/locales";

/**
 * Ruleta del Saber: motor de reglas puro. Por turnos: girar la ruleta (6 categorías + Comodín),
 * responder una pregunta de la categoría que salió; si acierta sigue girando y a los 3 aciertos
 * seguidos (o si sale el Comodín) juega por la insignia de una categoría que le falte. Si
 * falla, pasa el turno. Gana quien junta todas las insignias de la meta.
 *
 * La pantalla grande guarda el `RuletaState` (con la respuesta correcta); las vistas no la
 * incluyen hasta la fase `reveal`. El azar y el reloj entran por `Ctx`.
 */
export const RULETA_CATEGORIES = [
  "cine",
  "ciencia",
  "geografia",
  "deportes",
  "musica",
  "historia",
] as const satisfies readonly Category[];
export type RuletaCategory = (typeof RULETA_CATEGORIES)[number];

/** Casillas de la ruleta: las 6 categorías (0–5) y el Comodín (6). */
export const SLICE_COUNT = RULETA_CATEGORIES.length + 1;
export const WILD_SLICE = RULETA_CATEGORIES.length;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const GOALS = [3, 6] as const;
export type Goal = (typeof GOALS)[number];
export const isGoal = (value: unknown): value is Goal => value === 3 || value === 6;
/** Aciertos seguidos que dan derecho a jugar por una insignia. */
export const STREAK_FOR_BADGE = 3;

export const SPIN_WAIT_MS = 30_000;
/** Lo que tarda en frenar la ruleta en la tele. */
export const SPINNING_MS = 4500;
export const PICK_MS = 20_000;
export const QUESTION_MS = 20_000;
export const REVEAL_MS = 5000;

export type RuletaPhase = "spin" | "spinning" | "pick" | "question" | "reveal" | "over";

export interface RuletaPlayer {
  id: string;
  name: string;
  color: string;
  /** Categorías (índices 0–5) cuya insignia ya ganó. */
  badges: number[];
}

export interface RuletaState {
  v: 1;
  players: RuletaPlayer[];
  current: number;
  phase: RuletaPhase;
  goal: number;
  /** Casilla donde frenó la ruleta y cuántas veces se giró (para animarla). */
  slice: number;
  spins: number;
  /** Aciertos seguidos de quien juega. */
  streak: number;
  /** Categoría (0–5) de la pregunta en curso. */
  category: number;
  /** La pregunta en curso vale una insignia. */
  forBadge: boolean;
  /** Pregunta (índice en `QUESTIONS`) y orden de las opciones (la 0 original es la correcta). */
  q: number;
  order: number[];
  /** Lo que eligió quien juega (`null` = todavía nada o se acabó el tiempo). */
  choice: number | null;
  /** Preguntas ya usadas en la partida. */
  used: number[];
  deadline: number;
}

export interface Ctx {
  random: Random;
  now: number;
}

/** Lo que puede mandar un celular (entrada no confiable). */
export const RuletaInput = z.discriminatedUnion("t", [
  z.object({ t: z.literal("spin") }),
  z.object({ t: z.literal("pick"), category: z.number().int().min(0).max(5) }),
  z.object({ t: z.literal("answer"), choice: z.number().int().min(0).max(3) }),
]);
export type RuletaInput = z.infer<typeof RuletaInput>;

type Seat = { id: string; name: string; color: string };

export function createRuleta(seats: readonly Seat[], goal: Goal, ctx: Ctx): RuletaState {
  return {
    v: 1,
    players: seats
      .slice(0, MAX_PLAYERS)
      .map((seat) => ({ id: seat.id, name: seat.name, color: seat.color, badges: [] })),
    current: 0,
    phase: "spin",
    goal,
    slice: 0,
    spins: 0,
    streak: 0,
    category: 0,
    forBadge: false,
    q: -1,
    order: [0, 1, 2, 3],
    choice: null,
    used: [],
    deadline: ctx.now + SPIN_WAIT_MS,
  };
}

export function isRuletaState(value: unknown): value is RuletaState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<RuletaState>;
  return (
    state.v === 1 &&
    Array.isArray(state.players) &&
    typeof state.phase === "string" &&
    typeof state.current === "number" &&
    Array.isArray(state.used)
  );
}

/** Categorías cuya insignia le falta a un jugador. */
export const missing = (player: RuletaPlayer): number[] =>
  RULETA_CATEGORIES.map((_, index) => index).filter((index) => !player.badges.includes(index));

/** Lugar (0–3) de la respuesta correcta de la pregunta en curso. Solo para la pantalla. */
export const correctChoice = (state: RuletaState): number => state.order.indexOf(0);

function ask(state: RuletaState, category: number, forBadge: boolean, ctx: Ctx): RuletaState {
  const key = RULETA_CATEGORIES[category]!;
  const all = QUESTIONS.flatMap((question, index) => (question.category === key ? [index] : []));
  let pool = all.filter((index) => !state.used.includes(index));
  let used = state.used;
  // Se terminaron las de esta categoría: vuelven a entrar (menos la última que salió).
  if (pool.length === 0) {
    used = used.filter((index) => !all.includes(index));
    pool = all.filter((index) => index !== state.q);
  }
  const q = pool[randomInt(ctx.random, pool.length)]!;
  return {
    ...state,
    phase: "question",
    category,
    forBadge,
    q,
    order: shuffle([0, 1, 2, 3], ctx.random),
    choice: null,
    used: [...used, q],
    deadline: ctx.now + QUESTION_MS,
  };
}

function toPick(state: RuletaState, ctx: Ctx): RuletaState {
  const options = missing(state.players[state.current]!);
  // Con una sola insignia por ganar no hay nada que elegir.
  if (options.length === 1) return ask(state, options[0]!, true, ctx);
  return { ...state, phase: "pick", deadline: ctx.now + PICK_MS };
}

function toReveal(state: RuletaState, choice: number | null, ctx: Ctx): RuletaState {
  return { ...state, phase: "reveal", choice, deadline: ctx.now + REVEAL_MS };
}

/** Después de mostrar la respuesta: insignia, seguir girando o pasar el turno. */
function settle(state: RuletaState, ctx: Ctx): RuletaState {
  const right = state.choice !== null && state.choice === correctChoice(state);
  const spin = { phase: "spin" as const, deadline: ctx.now + SPIN_WAIT_MS };
  if (!right) {
    return { ...state, ...spin, streak: 0, current: (state.current + 1) % state.players.length };
  }
  if (state.forBadge) {
    const players = state.players.map((player, index) =>
      index === state.current && !player.badges.includes(state.category)
        ? { ...player, badges: [...player.badges, state.category] }
        : player,
    );
    if (players[state.current]!.badges.length >= state.goal) {
      return { ...state, players, phase: "over", streak: 0, deadline: 0 };
    }
    return { ...state, ...spin, players, streak: 0 };
  }
  const streak = state.streak + 1;
  if (streak >= STREAK_FOR_BADGE) return toPick({ ...state, streak: 0 }, ctx);
  return { ...state, ...spin, streak };
}

/** Una entrada de un celular. Solo juega quien tiene el turno; lo ilegal devuelve el mismo estado. */
export function play(
  state: RuletaState,
  playerId: string,
  input: RuletaInput,
  ctx: Ctx,
): RuletaState {
  const player = state.players[state.current];
  if (!player || player.id !== playerId) return state;
  switch (input.t) {
    case "spin":
      if (state.phase !== "spin") return state;
      return {
        ...state,
        phase: "spinning",
        slice: randomInt(ctx.random, SLICE_COUNT),
        spins: state.spins + 1,
        deadline: ctx.now + SPINNING_MS,
      };
    case "pick":
      if (state.phase !== "pick" || !missing(player).includes(input.category)) return state;
      return ask(state, input.category, true, ctx);
    case "answer":
      if (state.phase !== "question" || ctx.now > state.deadline) return state;
      return toReveal(state, input.choice, ctx);
  }
}

/** Vence un reloj (o `force`): la acción automática de cada fase. */
export function advance(state: RuletaState, ctx: Ctx, force = false): RuletaState {
  if (state.phase === "over" || (!force && ctx.now < state.deadline)) return state;
  const player = state.players[state.current]!;
  switch (state.phase) {
    case "spin":
      return play(state, player.id, { t: "spin" }, ctx);
    case "spinning":
      return state.slice === WILD_SLICE ? toPick(state, ctx) : ask(state, state.slice, false, ctx);
    case "pick":
      return ask(state, missing(player)[0] ?? 0, true, ctx);
    case "question":
      return toReveal(state, null, ctx);
    case "reveal":
      return settle(state, ctx);
  }
}

export interface RuletaPublicView {
  g: "ruleta";
  phase: RuletaPhase;
  players: RuletaPlayer[];
  current: number;
  goal: number;
  slice: number;
  spins: number;
  streak: number;
  category: number;
  forBadge: boolean;
  /** Pregunta y opciones (solo en `question` y `reveal`): la ven todos, también los que miran. */
  question: string | null;
  options: string[];
  /** Solo en `reveal`: la correcta y lo que eligió quien jugaba. */
  reveal: { correct: number; choice: number | null } | null;
  deadline: number;
  at: number;
}

export function publicView(state: RuletaState, locale: Locale, now: number): RuletaPublicView {
  const asking = state.phase === "question" || state.phase === "reveal";
  const text = asking ? QUESTIONS[state.q]?.text[locale] : undefined;
  return {
    g: "ruleta",
    phase: state.phase,
    players: state.players,
    current: state.current,
    goal: state.goal,
    slice: state.slice,
    spins: state.spins,
    streak: state.streak,
    category: state.category,
    forBadge: state.forBadge,
    question: text ? text[0] : null,
    options: text ? state.order.map((original) => text[original + 1]!) : [],
    reveal:
      state.phase === "reveal" ? { correct: correctChoice(state), choice: state.choice } : null,
    deadline: state.deadline,
    at: now,
  };
}

export interface RuletaPrivateView {
  /** Mi índice de jugador (-1 = espectador). */
  index: number;
  canSpin: boolean;
  /** Categorías entre las que puedo elegir para jugar por la insignia. */
  picks: number[];
  canAnswer: boolean;
}

export function privateView(state: RuletaState, playerId: string): RuletaPrivateView {
  const index = state.players.findIndex((player) => player.id === playerId);
  const mine = index >= 0 && index === state.current;
  return {
    index,
    canSpin: mine && state.phase === "spin",
    picks: mine && state.phase === "pick" ? missing(state.players[index]!) : [],
    canAnswer: mine && state.phase === "question",
  };
}
