import { describe, expect, it } from "vitest";

import { CANVAS_MAX, MAX_POINTS_PER_CHUNK } from "@/lib/games/aura-flow/constants";
import { ClientMessageSchema, RoomCodeSchema } from "@/lib/games/aura-flow/protocol";

const chunk = (points: number[]) => ({
  type: "stroke.chunk",
  chunk: { strokeId: "s1", seq: 0, tool: "pen", color: 2, size: 2, points },
});

describe("protocolo de Aura Flow", () => {
  it("normaliza códigos de sala y rechaza letras ambiguas", () => {
    expect(RoomCodeSchema.parse(" abcd ")).toBe("ABCD");
    for (const bad of ["ABCI", "OBCD", "AB1D", "ABC", "ABCDE"]) {
      expect(RoomCodeSchema.safeParse(bad).success).toBe(false);
    }
  });

  it("acepta un join válido y rechaza colores fuera de la paleta", () => {
    expect(
      ClientMessageSchema.safeParse({ type: "join", code: "WXYZ", name: "Ana", color: 3 }).success,
    ).toBe(true);
    expect(
      ClientMessageSchema.safeParse({ type: "join", code: "WXYZ", name: "Ana", color: 8 }).success,
    ).toBe(false);
  });

  it("valida coordenadas de trazos (con deltas): pares, rango y tamaño del lote", () => {
    expect(ClientMessageSchema.safeParse(chunk([0, 0, CANVAS_MAX, CANVAS_MAX])).success).toBe(true);
    expect(ClientMessageSchema.safeParse(chunk([CANVAS_MAX, 0, -CANVAS_MAX, 5])).success).toBe(
      true,
    );
    expect(ClientMessageSchema.safeParse(chunk([0, 0, 1])).success).toBe(false);
    expect(ClientMessageSchema.safeParse(chunk([0, CANVAS_MAX + 1])).success).toBe(false);
    expect(ClientMessageSchema.safeParse(chunk([-CANVAS_MAX - 1, 0])).success).toBe(false);
    expect(ClientMessageSchema.safeParse(chunk([0.5, 1])).success).toBe(false);
    const tooMany = Array.from({ length: MAX_POINTS_PER_CHUNK * 2 + 2 }, () => 1);
    expect(ClientMessageSchema.safeParse(chunk(tooMany)).success).toBe(false);
  });

  it("rechaza intentos vacíos o demasiado largos", () => {
    expect(ClientMessageSchema.safeParse({ type: "guess", text: "   " }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ type: "guess", text: "x".repeat(121) }).success).toBe(
      false,
    );
    expect(ClientMessageSchema.safeParse({ type: "guess", text: "mate" }).success).toBe(true);
  });

  it("rechaza tipos desconocidos y ajustes fuera de rango", () => {
    expect(ClientMessageSchema.safeParse({ type: "admin.godmode" }).success).toBe(false);
    expect(
      ClientMessageSchema.safeParse({ type: "settings.update", settings: { drawSeconds: 10 } })
        .success,
    ).toBe(false);
  });
});
