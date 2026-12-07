import { describe, expect, it } from "vitest";

import { contrastRatio, deltaE, hexToOklch, hexToRgb, rgbToOklab } from "@/lib/aura/color";
import {
  AURA_BACKGROUND,
  DEFAULT_AURA,
  extractAura,
  quantize,
  vivify,
  type PixelData,
} from "@/lib/aura/extract";

/** Imagen sintética: bandas verticales de color, con su proporción de ancho. */
function bands(colors: readonly [string, number][], alpha = 255, size = 40): PixelData {
  const total = colors.reduce((n, [, w]) => n + w, 0);
  const columns = colors.flatMap(([hex, w]) =>
    Array.from({ length: Math.round((w / total) * size) }, () => hexToRgb(hex)),
  );
  const data: number[] = [];
  for (let y = 0; y < size; y++) {
    for (const [r, g, b] of columns) data.push(r, g, b, alpha);
  }
  return { data, width: columns.length, height: size, channels: 4 };
}

const lab = (hex: string) => rgbToOklab(hexToRgb(hex));

describe("quantize", () => {
  it("encuentra los colores de la imagen ordenados por población", () => {
    const swatches = quantize(
      bands([
        ["#ff0000", 3],
        ["#0000ff", 1],
      ]),
    );
    expect(swatches).toHaveLength(2);
    expect(swatches[0]?.population).toBeCloseTo(0.75, 2);
    expect(deltaE(swatches[0]!.lab, lab("#ff0000"))).toBeLessThan(0.03);
    expect(deltaE(swatches[1]!.lab, lab("#0000ff"))).toBeLessThan(0.03);
  });

  it("acepta RGB sin alfa", () => {
    const data = [10, 200, 30, 10, 200, 30];
    expect(quantize({ data, width: 2, height: 1, channels: 3 })).toHaveLength(1);
  });

  it("ignora los píxeles transparentes", () => {
    expect(quantize(bands([["#ff0000", 1]], 0))).toEqual([]);
  });
});

describe("extractAura", () => {
  it("devuelve el aura de marca si no hay píxeles visibles", () => {
    expect(extractAura(bands([["#ff0000", 1]], 0))).toEqual(DEFAULT_AURA);
  });

  it("devuelve tres colores distintos y vivos para arte con color", () => {
    const palette = extractAura(
      bands([
        ["#101018", 5],
        ["#b0204a", 2],
        ["#1c6fd1", 2],
        ["#e8c04a", 1],
      ]),
    );
    expect(palette).toHaveLength(3);
    for (const [i, a] of palette.entries()) {
      expect(hexToOklch(a).c).toBeGreaterThan(0.1);
      for (const b of palette.slice(i + 1)) expect(deltaE(lab(a), lab(b))).toBeGreaterThan(0.09);
    }
  });

  it("no elige el fondo casi negro aunque sea mayoría", () => {
    const [primary] = extractAura(
      bands([
        ["#08080c", 9],
        ["#2fb36a", 1],
      ]),
    );
    expect(Math.abs(hexToOklch(primary).h - hexToOklch("#2fb36a").h)).toBeLessThan(15);
  });

  it("completa la paleta rotando el tono si el arte es de un solo color", () => {
    const palette = extractAura(bands([["#c0392b", 1]]));
    const hues = palette.map((hex) => hexToOklch(hex).h);
    expect(new Set(palette).size).toBe(3);
    expect(Math.abs(hues[1]! - hues[0]!)).toBeGreaterThan(20);
  });

  it("el primario siempre pasa AA sobre el fondo de la app", () => {
    for (const hex of ["#1b0f40", "#300000", "#002a12", "#202020"]) {
      const [primary] = extractAura(bands([[hex, 1]]));
      expect(contrastRatio(primary, AURA_BACKGROUND)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("vivify sube la luminosidad y el croma sin tocar los grises", () => {
    expect(hexToOklch(vivify("#1a0a3a")).l).toBeGreaterThanOrEqual(0.59);
    expect(hexToOklch(vivify("#6a5a7a")).c).toBeGreaterThanOrEqual(0.12);
    expect(hexToOklch(vivify("#444444")).c).toBeLessThan(0.01);
  });
});
