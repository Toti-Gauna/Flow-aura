import { z } from "zod";

import type { Random } from "@/lib/games/random";

/**
 * Reglas de la Generala (el juego rioplatense de cinco dados), como máquina de estados pura.
 *
 * - 1 a 6 jugadores. En cada turno, hasta 3 tiros; después del primero se guardan los dados
 *   que uno quiera y se vuelven a tirar los demás.
 * - Categorías: del 1 al 6 (suma de los dados de ese número), escalera 20 (1-2-3-4-5,
 *   2-3-4-5-6 o 3-4-5-6-1), full 30, póker 40, generala 50 y doble generala 100.
 * - "Servida" (armada en el primer tiro): +5 en escalera, full y póker. La generala servida
 *   gana la partida en el acto solo si la opción `servidaWins` está prendida (por defecto no).
 * - La doble generala vale 100 solo si la generala ya está anotada con sus 50.
 * - Cada categoría se anota una vez; se puede tachar (0) cualquiera que esté libre.
 * - Termina cuando todas las planillas están llenas; gana quien suma más.
 *
 * El azar entra por parámetro. Las funciones devuelven el estado nuevo, o `null` si la
 * jugada no vale.
 */
export const GENERALA_MIN_PLAYERS = 1;
export const GENERALA_MAX_PLAYERS = 6;
export const GENERALA_VERSION = 1;
export const DICE = 5;
export const MAX_ROLLS = 3;

export const CATEGORIES = [
  "n1",
  "n2",
  "n3",
  "n4",
  "n5",
  "n6",
  "escalera",
  "full",
  "poker",
  "generala",
  "doble",
] as const;
export type Category = (typeof CATEGORIES)[number];
const CategorySchema = z.enum(CATEGORIES);

export const BASE_POINTS = { escalera: 20, full: 30, poker: 40, generala: 50, doble: 100 } as const;
export const SERVIDA_BONUS = 5;

const PlayerSchema = z.object({
  id: z.string().min(1).max(32),
  name: z.string().max(32),
  color: z.string().max(32),
});
export type GeneralaPlayer = z.infer<typeof PlayerSchema>;

const Die = z.number().int().min(1).max(6);
const SheetSchema = z.partialRecord(CategorySchema, z.number().int().min(0).max(105));
export type Sheet = z.infer<typeof SheetSchema>;

const LastSchema = z.object({
  player: z.string(),
  category: CategorySchema,
  points: z.number().int().min(0),
  servida: z.boolean(),
  dice: z.array(Die).length(DICE),
});
export type GeneralaLast = z.infer<typeof LastSchema>;

export const GeneralaStateSchema = z.object({
  v: z.literal(GENERALA_VERSION),
  players: z.array(PlayerSchema).min(GENERALA_MIN_PLAYERS).max(GENERALA_MAX_PLAYERS),
  options: z.object({ servidaWins: z.boolean() }),
  sheets: z.record(z.string(), SheetSchema),
  turn: z
    .number()
    .int()
    .min(0)
    .max(GENERALA_MAX_PLAYERS - 1),
  phase: z.enum(["turn", "over"]),
  dice: z.array(Die).length(DICE),
  held: z.array(z.boolean()).length(DICE),
  /** Tiros hechos en este turno (0…3). */
  rolls: z.number().int().min(0).max(MAX_ROLLS),
  rollSeq: z.number().int().min(0),
  scoreSeq: z.number().int().min(0),
  last: LastSchema.nullable(),
  /** Quien ganó con generala servida (corta la partida). */
  servidaWinner: z.string().nullable(),
});
export type GeneralaState = z.infer<typeof GeneralaStateSchema>;

export interface GeneralaOptions {
  servidaWins?: boolean;
}

export function createGenerala(
  players: readonly GeneralaPlayer[],
  options: GeneralaOptions = {},
): GeneralaState {
  if (players.length < GENERALA_MIN_PLAYERS || players.length > GENERALA_MAX_PLAYERS) {
    throw new RangeError("La Generala se juega de 1 a 6.");
  }
  return {
    v: GENERALA_VERSION,
    players: players.map(({ id, name, color }) => ({ id, name, color })),
    options: { servidaWins: options.servidaWins ?? false },
    sheets: Object.fromEntries(players.map((p) => [p.id, {}])),
    turn: 0,
    phase: "turn",
    dice: [1, 1, 1, 1, 1],
    held: [false, false, false, false, false],
    rolls: 0,
    rollSeq: 0,
    scoreSeq: 0,
    last: null,
    servidaWinner: null,
  };
}

export function currentPlayer(state: GeneralaState): GeneralaPlayer {
  return state.players[state.turn]!;
}

function counts(dice: readonly number[]): number[] {
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const die of dice) out[die] = (out[die] ?? 0) + 1;
  return out;
}

const STRAIGHTS = ["12345", "23456", "13456"];

/** ¿Los dados arman esa jugada? (para las de número, si hay al menos uno). */
export function makes(dice: readonly number[], category: Category): boolean {
  const c = counts(dice);
  switch (category) {
    case "escalera":
      return STRAIGHTS.includes([...dice].sort((a, b) => a - b).join(""));
    case "full":
      return c.includes(3) && c.includes(2);
    case "poker":
      return c.some((n) => n >= 4);
    case "generala":
    case "doble":
      return c.includes(5);
    default:
      return (c[Number(category.slice(1))] ?? 0) > 0;
  }
}

/**
 * Puntos que daría anotar esos dados en una categoría. `servida`: armada en el primer tiro.
 * `sheet` hace falta para la doble (solo vale con la generala ya anotada).
 */
export function scoreFor(
  dice: readonly number[],
  category: Category,
  { servida = false, sheet = {} }: { servida?: boolean; sheet?: Sheet } = {},
): number {
  if (!makes(dice, category)) return 0;
  switch (category) {
    case "escalera":
    case "full":
    case "poker":
      return BASE_POINTS[category] + (servida ? SERVIDA_BONUS : 0);
    case "generala":
      return BASE_POINTS.generala;
    case "doble":
      return sheet.generala === BASE_POINTS.generala ? BASE_POINTS.doble : 0;
    default: {
      const face = Number(category.slice(1));
      return face * (counts(dice)[face] ?? 0);
    }
  }
}

export function total(sheet: Sheet): number {
  return CATEGORIES.reduce((sum, category) => sum + (sheet[category] ?? 0), 0);
}

export function openCategories(sheet: Sheet): Category[] {
  return CATEGORIES.filter((category) => sheet[category] === undefined);
}

function sheetOf(state: GeneralaState, id: string): Sheet {
  return state.sheets[id] ?? {};
}

export interface ScoreOption {
  category: Category;
  points: number;
}

/** Categorías libres de quien juega, con los puntos que daría cada una ahora. */
export function scoreOptions(state: GeneralaState): ScoreOption[] {
  if (state.phase !== "turn" || state.rolls === 0) return [];
  const sheet = sheetOf(state, currentPlayer(state).id);
  const servida = state.rolls === 1;
  return openCategories(sheet).map((category) => ({
    category,
    points: scoreFor(state.dice, category, { servida, sheet }),
  }));
}

/** Tira los dados que no están guardados. */
export function roll(state: GeneralaState, playerId: string, random: Random): GeneralaState | null {
  if (state.phase !== "turn" || currentPlayer(state).id !== playerId) return null;
  if (state.rolls >= MAX_ROLLS) return null;
  // Con los cinco guardados no hay nada que tirar.
  if (state.rolls > 0 && state.held.every(Boolean)) return null;
  const dice = state.dice.map((die, index) =>
    state.rolls > 0 && state.held[index] ? die : Math.min(6, Math.floor(random() * 6) + 1),
  );
  return { ...state, dice, rolls: state.rolls + 1, rollSeq: state.rollSeq + 1 };
}

/** Guarda o suelta un dado (después del primer tiro y antes del último). */
export function hold(
  state: GeneralaState,
  playerId: string,
  index: number,
  held: boolean,
): GeneralaState | null {
  if (state.phase !== "turn" || currentPlayer(state).id !== playerId) return null;
  if (state.rolls === 0 || state.rolls >= MAX_ROLLS) return null;
  if (!Number.isInteger(index) || index < 0 || index >= DICE) return null;
  if (state.held[index] === held) return state;
  return { ...state, held: state.held.map((value, i) => (i === index ? held : value)) };
}

/** Anota (o tacha, si da 0) una categoría libre con los dados actuales. */
export function score(
  state: GeneralaState,
  playerId: string,
  category: Category,
): GeneralaState | null {
  if (state.phase !== "turn" || currentPlayer(state).id !== playerId) return null;
  if (state.rolls === 0) return null;
  const sheet = sheetOf(state, playerId);
  if (sheet[category] !== undefined) return null;
  const servida = state.rolls === 1;
  const points = scoreFor(state.dice, category, { servida, sheet });
  const sheets = { ...state.sheets, [playerId]: { ...sheet, [category]: points } };
  const last: GeneralaLast = {
    player: playerId,
    category,
    points,
    servida: servida && points > 0 && category !== "doble" && !category.startsWith("n"),
    dice: [...state.dice],
  };
  const instantWin = state.options.servidaWins && servida && category === "generala" && points > 0;
  const full = state.players.every(
    (player) => openCategories(sheets[player.id] ?? {}).length === 0,
  );
  const base: GeneralaState = {
    ...state,
    sheets,
    last,
    scoreSeq: state.scoreSeq + 1,
    held: [false, false, false, false, false],
    rolls: 0,
  };
  if (instantWin) return { ...base, phase: "over", servidaWinner: playerId };
  if (full) return { ...base, phase: "over" };
  // Sigue quien todavía tenga casilleros libres (todos llenan a la par, salvo planillas raras).
  let turn = state.turn;
  for (let step = 1; step <= state.players.length; step++) {
    const index = (state.turn + step) % state.players.length;
    if (openCategories(sheets[state.players[index]!.id] ?? {}).length > 0) {
      turn = index;
      break;
    }
  }
  return { ...base, turn };
}

/** La mejor anotación disponible (para cuando el jugador se durmió o se desconectó). */
export function autoCategory(state: GeneralaState): Category | null {
  const list = scoreOptions(state);
  if (list.length === 0) return null;
  const best = list.reduce((a, b) => (b.points > a.points ? b : a));
  if (best.points > 0) return best.category;
  // Nada suma: se tacha lo que menos duele (el número más bajo; si no, la más difícil).
  const sacrifice: Category[] = [
    "n1",
    "doble",
    "n2",
    "generala",
    "n3",
    "poker",
    "n4",
    "escalera",
    "n5",
    "full",
    "n6",
  ];
  return sacrifice.find((category) => list.some((o) => o.category === category)) ?? best.category;
}

/** Termina la partida ya (desde la pantalla), con lo anotado hasta ahora. */
export function finishNow(state: GeneralaState): GeneralaState {
  return state.phase === "over" ? state : { ...state, phase: "over" };
}

export interface Standing {
  id: string;
  total: number;
  /** Puesto, con empates compartidos (1, 1, 3…). */
  place: number;
}

/** Tabla final. La generala servida (si corta la partida) va primera. */
export function standings(state: GeneralaState): Standing[] {
  const rows = state.players.map((player) => ({
    id: player.id,
    total: total(sheetOf(state, player.id)),
    wins: player.id === state.servidaWinner,
  }));
  rows.sort((a, b) => Number(b.wins) - Number(a.wins) || b.total - a.total);
  const out: Standing[] = [];
  rows.forEach((row, index) => {
    const previous = rows[index - 1];
    const tied = previous && previous.total === row.total && previous.wins === row.wins;
    out.push({ id: row.id, total: row.total, place: tied ? out[index - 1]!.place : index + 1 });
  });
  return out;
}

// ── Vistas ─────────────────────────────────────────────────────────────────────────────

const OptionSchema = z.object({ category: CategorySchema, points: z.number().int().min(0) });

export const GeneralaPublicViewSchema = z.object({
  game: z.literal("generala"),
  phase: z.enum(["turn", "over"]),
  players: z
    .array(PlayerSchema.extend({ sheet: SheetSchema, total: z.number().int().min(0) }))
    .min(GENERALA_MIN_PLAYERS)
    .max(GENERALA_MAX_PLAYERS),
  turn: z.string(),
  dice: z.array(Die).length(DICE),
  held: z.array(z.boolean()).length(DICE),
  rolls: z.number().int().min(0).max(MAX_ROLLS),
  rollSeq: z.number().int().min(0),
  last: LastSchema.nullable(),
  standings: z.array(
    z.object({ id: z.string(), total: z.number().int().min(0), place: z.number().int().min(1) }),
  ),
  servidaWinner: z.string().nullable(),
  locked: z.boolean(),
});
export type GeneralaPublicView = z.infer<typeof GeneralaPublicViewSchema>;

export const GeneralaPrivateViewSchema = z.object({
  game: z.literal("generala"),
  rollSeq: z.number().int().min(0),
  /** Categorías libres con sus puntos, solo si es mi turno y ya tiré. */
  options: z.array(OptionSchema),
});
export type GeneralaPrivateView = z.infer<typeof GeneralaPrivateViewSchema>;

export function publicView(state: GeneralaState, locked = false): GeneralaPublicView {
  return {
    game: "generala",
    phase: state.phase,
    players: state.players.map((player) => {
      const sheet = sheetOf(state, player.id);
      return { ...player, sheet: { ...sheet }, total: total(sheet) };
    }),
    turn: currentPlayer(state).id,
    dice: [...state.dice],
    held: [...state.held],
    rolls: state.rolls,
    rollSeq: state.rollSeq,
    last: state.last,
    standings: standings(state),
    servidaWinner: state.servidaWinner,
    locked,
  };
}

export function privateView(state: GeneralaState, playerId: string): GeneralaPrivateView {
  const mine = state.phase === "turn" && currentPlayer(state).id === playerId;
  return { game: "generala", rollSeq: state.rollSeq, options: mine ? scoreOptions(state) : [] };
}

// ── Entradas del celular (no confiables) ────────────────────────────────────────────────

export const GeneralaInputSchema = z.discriminatedUnion("t", [
  z.object({ t: z.literal("roll") }),
  z.object({
    t: z.literal("hold"),
    index: z
      .number()
      .int()
      .min(0)
      .max(DICE - 1),
    held: z.boolean(),
  }),
  z.object({ t: z.literal("score"), category: CategorySchema }),
]);
export type GeneralaInput = z.infer<typeof GeneralaInputSchema>;

export function applyInput(
  state: GeneralaState,
  from: string,
  raw: unknown,
  random: Random,
): GeneralaState | null {
  const parsed = GeneralaInputSchema.safeParse(raw);
  if (!parsed.success) return null;
  const input = parsed.data;
  switch (input.t) {
    case "roll":
      return roll(state, from, random);
    case "hold":
      return hold(state, from, input.index, input.held);
    case "score":
      return score(state, from, input.category);
  }
}
