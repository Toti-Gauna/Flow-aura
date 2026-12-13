/**
 * Geometría del tablero de Ludo: una grilla de 15×15 con la cruz clásica.
 *
 * - La pista tiene 52 casillas y se recorre en sentido horario. La casilla 0 es la salida del
 *   asiento 0 (arriba a la izquierda); cada asiento sale 13 casillas más adelante.
 * - El avance de una ficha (`progress`) va de -1 (en su casa de espera) a 56 (en la meta):
 *   0…50 sobre la pista, 51…55 en su pasillo de color y 56 en el centro.
 */
export const TRACK_LENGTH = 52;
export const SEAT_OFFSET = 13;
/** Última casilla de la pista antes de entrar al pasillo propio. */
export const LAST_TRACK_PROGRESS = 50;
export const HOME_PROGRESS = 56;
export const YARD = -1;
export const TOKENS_PER_PLAYER = 4;
export const BOARD_CELLS = 15;

export type Seat = 0 | 1 | 2 | 3;
export interface Cell {
  col: number;
  row: number;
}

function buildTrack(): Cell[] {
  const cells: Cell[] = [];
  const line = (fromCol: number, fromRow: number, dCol: number, dRow: number, count: number) => {
    for (let i = 0; i < count; i++)
      cells.push({ col: fromCol + dCol * i, row: fromRow + dRow * i });
  };
  line(1, 6, 1, 0, 5);
  line(6, 5, 0, -1, 6);
  line(7, 0, 0, 0, 1);
  line(8, 0, 0, 1, 6);
  line(9, 6, 1, 0, 6);
  line(14, 7, 0, 0, 1);
  line(14, 8, -1, 0, 6);
  line(8, 9, 0, 1, 6);
  line(7, 14, 0, 0, 1);
  line(6, 14, 0, -1, 6);
  line(5, 8, -1, 0, 6);
  line(0, 7, 0, 0, 1);
  line(0, 6, 0, 0, 1);
  return cells;
}

/** Las 52 casillas de la pista, en orden de recorrido. */
export const TRACK: readonly Cell[] = buildTrack();

/** Casillas seguras: las cuatro salidas y las cuatro estrellas. */
export const START_INDEXES: readonly number[] = [0, 13, 26, 39];
export const STAR_INDEXES: readonly number[] = [8, 21, 34, 47];
const SAFE = new Set<number>([...START_INDEXES, ...STAR_INDEXES]);

export function isSafeIndex(index: number): boolean {
  return SAFE.has(index);
}

/** Gira una celda 90° en sentido horario `times` veces (el asiento 0 es la referencia). */
export function rotateCell(cell: Cell, times: number): Cell {
  let { col, row } = cell;
  for (let i = 0; i < ((times % 4) + 4) % 4; i++) {
    [col, row] = [BOARD_CELLS - 1 - row, col];
  }
  return { col, row };
}

/** Índice de pista (0…51) de una ficha del asiento `seat`, o `null` si no está en la pista. */
export function trackIndex(seat: Seat, progress: number): number | null {
  if (progress < 0 || progress > LAST_TRACK_PROGRESS) return null;
  return (seat * SEAT_OFFSET + progress) % TRACK_LENGTH;
}

/** Los cuatro lugares de la casa de espera del asiento 0 (centros, en celdas). */
const YARD_SLOTS: readonly Cell[] = [
  { col: 1.75, row: 1.75 },
  { col: 3.25, row: 1.75 },
  { col: 1.75, row: 3.25 },
  { col: 3.25, row: 3.25 },
];

/** Los cuatro lugares de llegada del asiento 0, dentro de su triángulo del centro. */
const HOME_SLOTS: readonly Cell[] = [
  { col: 5.95, row: 6.25 },
  { col: 5.95, row: 7 },
  { col: 5.95, row: 7.75 },
  { col: 6.6, row: 7 },
];

/**
 * Centro de una ficha en coordenadas de celda (pueden ser fraccionarias): casa de espera,
 * pista, pasillo o meta.
 */
export function tokenCell(seat: Seat, token: number, progress: number): Cell {
  if (progress <= YARD) return rotateCell(YARD_SLOTS[token % 4]!, seat);
  if (progress >= HOME_PROGRESS) return rotateCell(HOME_SLOTS[token % 4]!, seat);
  if (progress > LAST_TRACK_PROGRESS) {
    return rotateCell({ col: progress - LAST_TRACK_PROGRESS, row: 7 }, seat);
  }
  return TRACK[trackIndex(seat, progress)!]!;
}

/** Las cinco celdas del pasillo de color de un asiento, de afuera hacia el centro. */
export function laneCells(seat: Seat): Cell[] {
  return [1, 2, 3, 4, 5].map((col) => rotateCell({ col, row: 7 }, seat));
}

/** Asientos según la cantidad de jugadores: de a dos, en esquinas opuestas. */
export function seatsFor(count: number): Seat[] {
  if (count <= 2) return [0, 2];
  if (count === 3) return [0, 1, 2];
  return [0, 1, 2, 3];
}
