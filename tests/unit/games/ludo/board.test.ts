import { describe, expect, it } from "vitest";

import {
  HOME_PROGRESS,
  STAR_INDEXES,
  START_INDEXES,
  TRACK,
  isSafeIndex,
  laneCells,
  rotateCell,
  seatsFor,
  tokenCell,
  trackIndex,
  type Seat,
} from "@/lib/games/ludo/board";

const key = (cell: { col: number; row: number }) => `${cell.col},${cell.row}`;

describe("tablero de Ludo", () => {
  it("la pista tiene 52 casillas distintas, contiguas y cerradas", () => {
    expect(TRACK).toHaveLength(52);
    expect(new Set(TRACK.map(key)).size).toBe(52);
    TRACK.forEach((cell, index) => {
      const next = TRACK[(index + 1) % 52]!;
      const distance = Math.max(Math.abs(cell.col - next.col), Math.abs(cell.row - next.row));
      expect(distance).toBe(1);
    });
  });

  it("la pista es simétrica: girar 90° la casilla i da la casilla i+13", () => {
    TRACK.forEach((cell, index) => {
      expect(rotateCell(cell, 1)).toEqual(TRACK[(index + 13) % 52]);
    });
  });

  it("cada asiento sale 13 casillas después del anterior y las salidas son seguras", () => {
    ([0, 1, 2, 3] as Seat[]).forEach((seat) => {
      expect(trackIndex(seat, 0)).toBe(START_INDEXES[seat]);
      expect(isSafeIndex(trackIndex(seat, 0)!)).toBe(true);
    });
    STAR_INDEXES.forEach((index) => expect(isSafeIndex(index)).toBe(true));
    expect(isSafeIndex(1)).toBe(false);
  });

  it("fuera de la pista no hay índice", () => {
    expect(trackIndex(0, -1)).toBeNull();
    expect(trackIndex(0, 51)).toBeNull();
    expect(trackIndex(2, 50)).toBe(24);
  });

  it("el pasillo empieza pegado a la última casilla de la pista y no pisa la pista", () => {
    const track = new Set(TRACK.map(key));
    ([0, 1, 2, 3] as Seat[]).forEach((seat) => {
      const lane = laneCells(seat);
      expect(lane).toHaveLength(5);
      lane.forEach((cell) => expect(track.has(key(cell))).toBe(false));
      const last = tokenCell(seat, 0, 50);
      const first = tokenCell(seat, 0, 51);
      expect(Math.abs(last.col - first.col) + Math.abs(last.row - first.row)).toBe(1);
      expect(tokenCell(seat, 0, 55)).toEqual(lane[4]);
    });
  });

  it("las fichas en casa y en la meta quedan dentro del tablero y no se enciman", () => {
    ([0, 1, 2, 3] as Seat[]).forEach((seat) => {
      for (const progress of [-1, HOME_PROGRESS]) {
        const cells = [0, 1, 2, 3].map((token) => tokenCell(seat, token, progress));
        expect(new Set(cells.map(key)).size).toBe(4);
        cells.forEach((cell) => {
          expect(cell.col).toBeGreaterThanOrEqual(0);
          expect(cell.col).toBeLessThanOrEqual(14);
          expect(cell.row).toBeGreaterThanOrEqual(0);
          expect(cell.row).toBeLessThanOrEqual(14);
        });
      }
    });
  });

  it("de a dos se juega en esquinas opuestas", () => {
    expect(seatsFor(2)).toEqual([0, 2]);
    expect(seatsFor(3)).toEqual([0, 1, 2]);
    expect(seatsFor(4)).toEqual([0, 1, 2, 3]);
  });
});
