import { z } from "zod";

import type { Random } from "@/lib/games/random";

import { HOME_PROGRESS, TOKENS_PER_PLAYER, YARD, isSafeIndex, seatsFor, trackIndex } from "./board";

/**
 * Reglas del Ludo (el juego tradicional de cruz y círculo), como máquina de estados pura.
 *
 * - 2 a 4 jugadores, 4 fichas cada uno. De a dos se sientan en esquinas opuestas.
 * - Con un 6 una ficha sale de su casa de espera. Un 6 da otro tiro; el tercer 6 seguido
 *   pierde el turno sin mover.
 * - Capturar (caer sobre una ficha rival sola, fuera de una casilla segura) la manda a su
 *   casa de espera y da otro tiro. Llegar a la meta también da otro tiro.
 * - Casillas seguras: las salidas y las estrellas. Dos fichas del mismo color en una casilla
 *   forman un bloqueo: no se pueden capturar (pero no cortan el paso).
 * - A la meta se llega con el número justo.
 * - La partida sigue hasta que queda un solo jugador sin terminar: así hay podio completo.
 *
 * El azar entra por parámetro (`Random`): la pantalla usa `Math.random`; los tests, una
 * semilla. Las funciones devuelven el estado nuevo, o `null` si la jugada no vale.
 */
export const LUDO_MIN_PLAYERS = 2;
export const LUDO_MAX_PLAYERS = 4;
export const LUDO_VERSION = 1;

const SeatSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
const PlayerSchema = z.object({
  id: z.string().min(1).max(32),
  name: z.string().max(32),
  color: z.string().max(32),
  seat: SeatSchema,
});
export type LudoPlayer = z.infer<typeof PlayerSchema>;

const Progress = z.number().int().min(YARD).max(HOME_PROGRESS);
const TokenRef = z.object({ player: z.string(), token: z.number().int().min(0).max(3) });

const EventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("move"),
    player: z.string(),
    token: z.number().int().min(0).max(3),
    from: Progress,
    to: Progress,
    captured: z.array(TokenRef),
    /** La jugada dio otro tiro. */
    again: z.boolean(),
  }),
  z.object({
    type: z.literal("pass"),
    player: z.string(),
    reason: z.enum(["no-moves", "three-sixes"]),
  }),
]);
export type LudoEvent = z.infer<typeof EventSchema>;

export const LudoStateSchema = z.object({
  v: z.literal(LUDO_VERSION),
  players: z.array(PlayerSchema).min(LUDO_MIN_PLAYERS).max(LUDO_MAX_PLAYERS),
  /** Avance de las 4 fichas de cada jugador (por id). */
  tokens: z.record(z.string(), z.array(Progress).length(TOKENS_PER_PLAYER)),
  /** Índice en `players` de quien juega. */
  turn: z.number().int().min(0).max(3),
  phase: z.enum(["roll", "move", "over"]),
  die: z.number().int().min(1).max(6).nullable(),
  /** Seis seguidos en este turno. */
  sixes: z.number().int().min(0).max(3),
  /** Fichas que se pueden mover con el dado actual (en fase `move`). */
  legal: z.array(z.number().int().min(0).max(3)),
  /** Ids en orden de llegada. */
  ranking: z.array(z.string()),
  /** Contadores para que la pantalla anime cada tiro y cada jugada una sola vez. */
  rollSeq: z.number().int().min(0),
  eventSeq: z.number().int().min(0),
  last: EventSchema.nullable(),
});
export type LudoState = z.infer<typeof LudoStateSchema>;

export interface LudoSeatInput {
  id: string;
  name: string;
  color: string;
}

/** Arranca una partida con los jugadores en orden de llegada. */
export function createLudo(players: readonly LudoSeatInput[]): LudoState {
  if (players.length < LUDO_MIN_PLAYERS || players.length > LUDO_MAX_PLAYERS) {
    throw new RangeError("Ludo se juega de a 2, 3 o 4.");
  }
  const seats = seatsFor(players.length);
  const seated = players.map((player, index) => ({
    id: player.id,
    name: player.name,
    color: player.color,
    seat: seats[index]!,
  }));
  return {
    v: LUDO_VERSION,
    players: seated,
    tokens: Object.fromEntries(
      seated.map((p) => [p.id, Array<number>(TOKENS_PER_PLAYER).fill(YARD)]),
    ),
    turn: 0,
    phase: "roll",
    die: null,
    sixes: 0,
    legal: [],
    ranking: [],
    rollSeq: 0,
    eventSeq: 0,
    last: null,
  };
}

export function currentPlayer(state: LudoState): LudoPlayer {
  return state.players[state.turn]!;
}

function tokensOf(state: LudoState, id: string): readonly number[] {
  return state.tokens[id] ?? [];
}

export function homeCount(state: LudoState, id: string): number {
  return tokensOf(state, id).filter((p) => p === HOME_PROGRESS).length;
}

function finished(state: LudoState, id: string): boolean {
  return homeCount(state, id) === TOKENS_PER_PLAYER;
}

/** Avance al que llega una ficha con ese dado, o `null` si no puede moverse. */
export function destination(progress: number, die: number): number | null {
  if (progress === HOME_PROGRESS) return null;
  if (progress === YARD) return die === 6 ? 0 : null;
  const target = progress + die;
  return target <= HOME_PROGRESS ? target : null;
}

/** Fichas rivales que caerían capturadas si `player` llega a `progress`. */
export function capturesAt(
  state: LudoState,
  player: LudoPlayer,
  progress: number,
): { player: string; token: number }[] {
  const index = trackIndex(player.seat, progress);
  if (index === null || isSafeIndex(index)) return [];
  const captured: { player: string; token: number }[] = [];
  for (const rival of state.players) {
    if (rival.id === player.id) continue;
    const there = tokensOf(state, rival.id)
      .map((p, token) => ({ p, token }))
      .filter(({ p }) => trackIndex(rival.seat, p) === index);
    // Dos o más del mismo color son un bloqueo: no se capturan.
    if (there.length === 1) captured.push({ player: rival.id, token: there[0]!.token });
  }
  return captured;
}

export interface LudoOption {
  token: number;
  from: number;
  to: number;
  /** Cuántas fichas rivales captura. */
  captures: number;
  /** Llega a la meta. */
  home: boolean;
  /** Sale de la casa de espera. */
  leaves: boolean;
}

/** Jugadas posibles de quien tiene el turno con el dado actual. */
export function options(state: LudoState): LudoOption[] {
  if (state.phase !== "move" || state.die === null) return [];
  const player = currentPlayer(state);
  const tokens = tokensOf(state, player.id);
  return state.legal.map((token) => {
    const from = tokens[token]!;
    const to = destination(from, state.die!)!;
    return {
      token,
      from,
      to,
      captures: capturesAt(state, player, to).length,
      home: to === HOME_PROGRESS,
      leaves: from === YARD,
    };
  });
}

function legalTokens(state: LudoState, id: string, die: number): number[] {
  const tokens = tokensOf(state, id);
  const legal: number[] = [];
  tokens.forEach((progress, token) => {
    if (destination(progress, die) !== null) legal.push(token);
  });
  return legal;
}

/** Tira el dado. Solo quien tiene el turno, en fase `roll`. */
export function roll(state: LudoState, playerId: string, random: Random): LudoState | null {
  if (state.phase !== "roll" || currentPlayer(state).id !== playerId) return null;
  const die = Math.min(6, Math.floor(random() * 6) + 1);
  const sixes = die === 6 ? state.sixes + 1 : 0;
  return {
    ...state,
    phase: "move",
    die,
    sixes,
    // El tercer 6 seguido pierde el turno: no hay jugada.
    legal: sixes >= 3 ? [] : legalTokens(state, playerId, die),
    rollSeq: state.rollSeq + 1,
  };
}

function nextTurn(state: LudoState, from: number): number {
  for (let step = 1; step <= state.players.length; step++) {
    const index = (from + step) % state.players.length;
    if (!finished(state, state.players[index]!.id)) return index;
  }
  return from;
}

function advance(state: LudoState, again: boolean): LudoState {
  const pending = state.players.filter((p) => !finished(state, p.id));
  if (pending.length <= 1) {
    const ranking = [...state.ranking, ...pending.map((p) => p.id)];
    return { ...state, phase: "over", die: state.die, legal: [], sixes: 0, ranking };
  }
  const stays = again && !finished(state, currentPlayer(state).id);
  return {
    ...state,
    phase: "roll",
    legal: [],
    sixes: stays ? state.sixes : 0,
    turn: stays ? state.turn : nextTurn(state, state.turn),
  };
}

/** Mueve una ficha con el dado ya tirado. */
export function move(state: LudoState, playerId: string, token: number): LudoState | null {
  if (state.phase !== "move" || state.die === null) return null;
  const player = currentPlayer(state);
  if (player.id !== playerId || !state.legal.includes(token)) return null;
  const from = tokensOf(state, playerId)[token]!;
  const to = destination(from, state.die)!;
  const captured = capturesAt(state, player, to);
  const tokens: Record<string, number[]> = { ...state.tokens };
  tokens[playerId] = tokensOf(state, playerId).map((p, i) => (i === token ? to : p));
  for (const hit of captured) {
    tokens[hit.player] = tokensOf(state, hit.player).map((p, i) => (i === hit.token ? YARD : p));
  }
  const again = state.die === 6 || captured.length > 0 || to === HOME_PROGRESS;
  let next: LudoState = { ...state, tokens };
  const done = finished(next, playerId);
  if (done) next = { ...next, ranking: [...next.ranking, playerId] };
  next = {
    ...next,
    eventSeq: state.eventSeq + 1,
    last: { type: "move", player: playerId, token, from, to, captured, again: again && !done },
  };
  return advance(next, again);
}

/** Pasa el turno cuando no hay jugada (sin movimientos o tercer 6). Lo llama la pantalla. */
export function pass(state: LudoState): LudoState | null {
  if (state.phase !== "move" || state.legal.length > 0) return null;
  const player = currentPlayer(state);
  const threeSixes = state.sixes >= 3;
  const next: LudoState = {
    ...state,
    eventSeq: state.eventSeq + 1,
    last: { type: "pass", player: player.id, reason: threeSixes ? "three-sixes" : "no-moves" },
  };
  // Un 6 sin jugada posible igual da otro tiro (salvo que sea el tercero).
  return advance(next, state.die === 6 && !threeSixes);
}

/** La ficha que conviene mover cuando el jugador no elige (se durmió o se desconectó). */
export function autoPick(state: LudoState): number | null {
  const list = options(state);
  if (list.length === 0) return null;
  const score = (o: LudoOption) =>
    o.captures * 1000 + (o.home ? 500 : 0) + (o.leaves ? 200 : 0) + o.from;
  return list.reduce((best, o) => (score(o) > score(best) ? o : best)).token;
}

/** Suma del avance de las fichas (0…224): desempata a quienes no terminaron. */
export function totalProgress(state: LudoState, id: string): number {
  return tokensOf(state, id).reduce((sum, p) => sum + (p + 1), 0);
}

/** Termina la partida ya (desde la pantalla): los que no llegaron se ordenan por avance. */
export function finishNow(state: LudoState): LudoState {
  if (state.phase === "over") return state;
  const rest = state.players
    .filter((p) => !state.ranking.includes(p.id))
    .sort((a, b) => totalProgress(state, b.id) - totalProgress(state, a.id));
  return {
    ...state,
    phase: "over",
    legal: [],
    sixes: 0,
    ranking: [...state.ranking, ...rest.map((p) => p.id)],
  };
}

/** Casillas por las que pasa una ficha al ir de `from` a `to` (para animar paso a paso). */
export function stepPath(from: number, to: number): number[] {
  if (from === YARD) return [to];
  const path: number[] = [];
  for (let p = from + 1; p <= to; p++) path.push(p);
  return path;
}

// ── Vistas ─────────────────────────────────────────────────────────────────────────────

const PublicPlayer = PlayerSchema.extend({
  tokens: z.array(Progress).length(TOKENS_PER_PLAYER),
  home: z.number().int().min(0).max(4),
  /** Puesto (1…4) si ya terminó. */
  place: z.number().int().min(1).max(4).nullable(),
});

export const LudoPublicViewSchema = z.object({
  game: z.literal("ludo"),
  phase: z.enum(["roll", "move", "over"]),
  players: z.array(PublicPlayer).min(LUDO_MIN_PLAYERS).max(LUDO_MAX_PLAYERS),
  /** Id de quien juega. */
  turn: z.string(),
  die: z.number().int().min(1).max(6).nullable(),
  rollSeq: z.number().int().min(0),
  /** Cuántas jugadas posibles hay con el dado actual. */
  choices: z.number().int().min(0).max(4),
  forfeit: z.boolean(),
  ranking: z.array(z.string()),
  last: EventSchema.nullable(),
  /** La pantalla está animando: los controles esperan. */
  locked: z.boolean(),
});
export type LudoPublicView = z.infer<typeof LudoPublicViewSchema>;

const OptionSchema = z.object({
  token: z.number().int().min(0).max(3),
  from: Progress,
  to: Progress,
  captures: z.number().int().min(0),
  home: z.boolean(),
  leaves: z.boolean(),
});

export const LudoPrivateViewSchema = z.object({
  game: z.literal("ludo"),
  rollSeq: z.number().int().min(0),
  /** Jugadas para elegir, solo si es mi turno y hay dado tirado. */
  options: z.array(OptionSchema),
});
export type LudoPrivateView = z.infer<typeof LudoPrivateViewSchema>;

/** Lo que ven todos los celulares. */
export function publicView(state: LudoState, locked = false): LudoPublicView {
  return {
    game: "ludo",
    phase: state.phase,
    players: state.players.map((player) => {
      const place = state.ranking.indexOf(player.id);
      return {
        ...player,
        tokens: [...tokensOf(state, player.id)],
        home: homeCount(state, player.id),
        place:
          place >= 0 && (state.phase === "over" || finished(state, player.id)) ? place + 1 : null,
      };
    }),
    turn: currentPlayer(state).id,
    die: state.die,
    rollSeq: state.rollSeq,
    choices: state.phase === "move" ? state.legal.length : 0,
    forfeit: state.phase === "move" && state.sixes >= 3,
    ranking: [...state.ranking],
    last: state.last,
    locked,
  };
}

/** Lo que ve solo un jugador: sus jugadas posibles cuando le toca elegir. */
export function privateView(state: LudoState, playerId: string): LudoPrivateView {
  const mine = state.phase === "move" && currentPlayer(state).id === playerId;
  return { game: "ludo", rollSeq: state.rollSeq, options: mine ? options(state) : [] };
}

// ── Entradas del celular (no confiables) ────────────────────────────────────────────────

export const LudoInputSchema = z.discriminatedUnion("t", [
  z.object({ t: z.literal("roll") }),
  z.object({ t: z.literal("move"), token: z.number().int().min(0).max(3) }),
]);
export type LudoInput = z.infer<typeof LudoInputSchema>;

/** Aplica una entrada de un celular; `null` si no vale (no es su turno, jugada ilegal…). */
export function applyInput(
  state: LudoState,
  from: string,
  raw: unknown,
  random: Random,
): LudoState | null {
  const parsed = LudoInputSchema.safeParse(raw);
  if (!parsed.success) return null;
  const input = parsed.data;
  return input.t === "roll" ? roll(state, from, random) : move(state, from, input.token);
}
