import { sample, shuffle, type Random } from "../random";

/**
 * Memoria: lógica pura del juego de parejas. Sin DOM ni reloj: la pantalla
 * (`components/games/memoria`) maneja el tiempo y cuándo dar vuelta una pareja que no
 * coincidió. El azar entra por parámetro (en los tests, con semilla).
 */

export type MemoriaSizeId = "4x3" | "4x4" | "6x4";

export interface MemoriaSize {
  id: MemoriaSizeId;
  cols: number;
  rows: number;
  /** Columnas en pantallas angostas (mismas cartas, más filas). */
  narrowCols: number;
}

export const MEMORIA_SIZES: readonly MemoriaSize[] = [
  { id: "4x3", cols: 4, rows: 3, narrowCols: 3 },
  { id: "4x4", cols: 4, rows: 4, narrowCols: 4 },
  { id: "6x4", cols: 6, rows: 4, narrowCols: 4 },
];

export const DEFAULT_MEMORIA_SIZE: MemoriaSizeId = "4x4";

export function memoriaSize(id: MemoriaSizeId): MemoriaSize {
  return MEMORIA_SIZES.find((size) => size.id === id) ?? MEMORIA_SIZES[1]!;
}

export const pairsOf = (size: MemoriaSize): number => (size.cols * size.rows) / 2;

export interface MemoriaCard {
  /** Posición en el mazo (estable durante la partida). */
  id: number;
  /** Clave de la pareja: dos cartas con la misma clave coinciden. */
  pair: string;
}

export type MemoriaStatus = "ready" | "playing" | "won";

export interface MemoriaState {
  size: MemoriaSizeId;
  cards: readonly MemoriaCard[];
  /** Cartas boca arriba sin resolver (ids): ninguna, una, o dos que no coincidieron. */
  open: readonly number[];
  /** Parejas encontradas (claves). */
  matched: readonly string[];
  /** Jugadas: cada vez que se da vuelta la segunda carta. */
  moves: number;
  status: MemoriaStatus;
}

export type FlipResult = "ignored" | "first" | "match" | "miss" | "won";

/**
 * Mazo mezclado: elige al azar las parejas que entran en el tablero y duplica cada una. Si
 * hay menos claves que parejas, lanza un error (la página pasa de sobra).
 */
export function createDeck(
  keys: readonly string[],
  size: MemoriaSize,
  random: Random,
): MemoriaCard[] {
  const unique = [...new Set(keys)];
  const pairs = pairsOf(size);
  if (unique.length < pairs) {
    throw new Error(`Memoria ${size.id} necesita ${pairs} títulos y hay ${unique.length}`);
  }
  const chosen = sample(unique, pairs, random);
  return shuffle([...chosen, ...chosen], random).map((pair, id) => ({ id, pair }));
}

export function createGame(
  keys: readonly string[],
  sizeId: MemoriaSizeId,
  random: Random,
): MemoriaState {
  return {
    size: sizeId,
    cards: createDeck(keys, memoriaSize(sizeId), random),
    open: [],
    matched: [],
    moves: 0,
    status: "ready",
  };
}

export const isMatched = (state: MemoriaState, card: MemoriaCard): boolean =>
  state.matched.includes(card.pair);

export const isFaceUp = (state: MemoriaState, card: MemoriaCard): boolean =>
  state.open.includes(card.id) || isMatched(state, card);

/** Hay dos cartas boca arriba que no coincidieron, esperando volver a taparse. */
export const hasPendingMiss = (state: MemoriaState): boolean => state.open.length === 2;

/** Tapa la pareja que no coincidió. */
export function hideMiss(state: MemoriaState): MemoriaState {
  return hasPendingMiss(state) ? { ...state, open: [] } : state;
}

/**
 * Da vuelta una carta. Reglas:
 * - Una carta ya boca arriba (o de una pareja encontrada) no hace nada.
 * - Con dos cartas que no coincidieron todavía a la vista, se tapan y la nueva es la primera
 *   de la jugada siguiente (no hace falta esperar la animación).
 * - La segunda carta cuenta una jugada: si coincide queda encontrada; si era la última
 *   pareja, se gana.
 */
export function flip(
  state: MemoriaState,
  cardId: number,
): { state: MemoriaState; result: FlipResult } {
  const card = state.cards[cardId];
  if (!card || state.status === "won") return { state, result: "ignored" };
  if (isMatched(state, card)) return { state, result: "ignored" };

  const base = hasPendingMiss(state) ? { ...state, open: [] as readonly number[] } : state;
  // La carta que ya está boca arriba esperando pareja no cuenta. (Tocar una de las dos que
  // no coincidieron sí: se tapan y esa vuelve a ser la primera.)
  if (base.open.includes(cardId)) return { state, result: "ignored" };

  const first = base.open[0];
  if (first === undefined) {
    return { state: { ...base, open: [cardId], status: "playing" }, result: "first" };
  }

  const moves = base.moves + 1;
  if (base.cards[first]!.pair !== card.pair) {
    return { state: { ...base, open: [first, cardId], moves }, result: "miss" };
  }
  const matched = [...base.matched, card.pair];
  const won = matched.length * 2 === base.cards.length;
  return {
    state: { ...base, open: [], matched, moves, status: won ? "won" : "playing" },
    result: won ? "won" : "match",
  };
}

/** Estrellas (1 a 3) según las jugadas: perfecto o casi, 3; hasta el doble de parejas, 2. */
export function stars(pairs: number, moves: number): 1 | 2 | 3 {
  if (moves <= Math.ceil(pairs * 1.5)) return 3;
  if (moves <= pairs * 2.25) return 2;
  return 1;
}

/**
 * Puntaje de una partida ganada: base por pareja, menos lo que sobró de jugadas y de tiempo.
 * Nunca baja de 100 por pareja ni depende del azar.
 */
export function score(pairs: number, moves: number, seconds: number): number {
  const extraMoves = Math.max(0, moves - pairs);
  const raw = pairs * 1000 - extraMoves * 120 - Math.floor(Math.max(0, seconds)) * 10;
  return Math.max(pairs * 100, Math.round(raw));
}

export interface MemoriaRecord {
  moves: number;
  seconds: number;
}

/** ¿`next` es mejor marca que `best`? Menos jugadas; a igualdad, menos tiempo. */
export function isBetterRecord(next: MemoriaRecord, best: MemoriaRecord | null): boolean {
  if (!best) return true;
  if (next.moves !== best.moves) return next.moves < best.moves;
  return next.seconds < best.seconds;
}

/** "1:05" */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
