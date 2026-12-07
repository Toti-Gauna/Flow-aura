import { describe, expect, it } from "vitest";

import { BoardLog } from "@/lib/games/aura-flow/board-log";
import { CANVAS_MAX, ROOM_CODE_ALPHABET } from "@/lib/games/aura-flow/constants";
import type { StrokeChunk } from "@/lib/games/aura-flow/protocol";
import { nextRandom, secureRoomCode, secureToken } from "@/lib/games/aura-flow/random";
import { encodePoints } from "@/lib/games/aura-flow/stroke/codec";
import {
  pickReplacement,
  pickWordOptions,
  STARTER_WORDS_ES_AR,
  type Word,
} from "@/lib/games/aura-flow/words";

const words: Word[] = [
  { id: "a", text: "gato", category: "animales", difficulty: 1 },
  { id: "b", text: "sol", category: "naturaleza", difficulty: 1 },
  { id: "c", text: "mate", category: "cultura", difficulty: 2 },
  { id: "d", text: "obelisco", category: "cultura", difficulty: 3 },
];

describe("palabras", () => {
  it("elige una opción por dificultad, sin repetir y evitando las usadas", () => {
    const [options] = pickWordOptions(words, ["a"], [1, 2, 3], 7);
    expect(options.map((w) => w.id)).toEqual(["b", "c", "d"]);
  });

  it("no repite opciones aunque falten palabras de una dificultad", () => {
    const [options] = pickWordOptions(words, [], [1, 1, 1], 1);
    expect(new Set(options.map((w) => w.id)).size).toBe(3);
  });

  it("al pasar, busca otra palabra de la misma dificultad", () => {
    const [word] = pickReplacement(words, [], words[0]!, 3);
    expect(word.id).toBe("b");
  });

  it("el pack inicial es-AR tiene ids únicos y las tres dificultades", () => {
    expect(new Set(STARTER_WORDS_ES_AR.map((w) => w.id)).size).toBe(STARTER_WORDS_ES_AR.length);
    expect(new Set(STARTER_WORDS_ES_AR.map((w) => w.text)).size).toBe(STARTER_WORDS_ES_AR.length);
    for (const d of [1, 2, 3])
      expect(STARTER_WORDS_ES_AR.some((w) => w.difficulty === d)).toBe(true);
  });
});

describe("aleatoriedad", () => {
  it("el generador es determinista por semilla", () => {
    expect(nextRandom(123)).toEqual(nextRandom(123));
    expect(nextRandom(123)[0]).not.toBe(nextRandom(124)[0]);
  });

  it("genera códigos de sala con el alfabeto sin ambigüedades", () => {
    for (let i = 0; i < 200; i++) {
      const code = secureRoomCode();
      expect(code).toHaveLength(4);
      for (const char of code) expect(ROOM_CODE_ALPHABET).toContain(char);
    }
    expect(secureToken()).toMatch(/^[0-9a-f]{48}$/);
  });
});

describe("registro del tablero", () => {
  const chunk = (strokeId: string, seq: number, points = [1, 2, 3, 4]): StrokeChunk => ({
    strokeId,
    seq,
    tool: "pen",
    color: 0,
    size: 2,
    points,
  });

  it("acumula lotes, ignora duplicados y tolera saltos de secuencia", () => {
    const log = new BoardLog();
    expect(log.append(chunk("s", 0))).toBe("accepted");
    expect(log.append(chunk("s", 0))).toBe("duplicate");
    expect(log.append(chunk("s", 2, [5, 6]))).toBe("accepted");
    expect(log.append(chunk("s", 1))).toBe("duplicate");
    // [1, 2, +3, +4] → (1, 2), (4, 6); el lote siguiente arranca absoluto.
    expect(log.strokes()[0]!.points).toEqual([1, 2, 4, 6, 5, 6]);
    expect(log.snapshot()[0]!.points).toEqual(encodePoints([1, 2, 4, 6, 5, 6]));
  });

  it("rechaza lotes cuyos puntos decodificados salen del lienzo", () => {
    const log = new BoardLog();
    expect(log.append(chunk("s", 0, [CANVAS_MAX, 0, 1, 0]))).toBe("rejected");
    expect(log.append(chunk("s", 0, [0, 0, -1, 0]))).toBe("rejected");
    expect(log.strokeCount).toBe(0);
  });

  it("rechaza trazos que no empiezan en seq 0 y lotes tras cerrar el trazo", () => {
    const log = new BoardLog();
    expect(log.append(chunk("s", 3))).toBe("rejected");
    log.append(chunk("t", 0));
    expect(log.end("t")).toBe(true);
    expect(log.end("t")).toBe(false);
    expect(log.append(chunk("t", 1))).toBe("rejected");
  });

  it("deshace el último trazo, limpia y versiona los cambios", () => {
    const log = new BoardLog();
    log.append(chunk("a", 0));
    log.append(chunk("b", 0));
    const version = log.version;
    expect(log.undo()).toBe("b");
    expect(log.version).toBeGreaterThan(version);
    expect(log.snapshot().map((s) => s.strokeId)).toEqual(["a"]);
    log.clear();
    expect(log.strokeCount).toBe(0);
    expect(log.undo()).toBeNull();
  });

  it("el snapshot es una copia: mutarlo no afecta al registro", () => {
    const log = new BoardLog();
    log.append(chunk("a", 0));
    log.strokes()[0]!.points.push(99);
    log.snapshot()[0]!.points.push(99);
    expect(log.strokes()[0]!.points).toEqual([1, 2, 4, 6]);
  });
});
