import { describe, expect, it } from "vitest";

import {
  contrastRatio,
  deltaE,
  hexToOklch,
  hexToRgb,
  isHex,
  oklabToRgb,
  oklchToHex,
  relativeLuminance,
  rgbToHex,
  rgbToOklab,
} from "@/lib/aura/color";
import { AA_TEXT, ensureContrast, readableOn } from "@/lib/aura/contrast";
import { auraGlow, auraGradient, auraStyle, auraVars } from "@/lib/aura/gradient";

describe("conversión de color", () => {
  it("valida hex de 6 dígitos (con o sin #) y rechaza el resto", () => {
    expect(isHex("#7b5cff")).toBe(true);
    expect(isHex("#7B5CFF")).toBe(true);
    expect(isHex("#fff")).toBe(false);
    expect(isHex("7b5cff")).toBe(true);
    expect(isHex("#7b5cfg")).toBe(false);
    expect(() => hexToRgb("rojo")).toThrow(/inválido/);
    expect(hexToRgb("#ffffff")).toEqual([255, 255, 255]);
    expect(rgbToHex([123, 92, 255])).toBe("#7b5cff");
  });

  it("ida y vuelta RGB → OKLab → RGB sin pérdida visible", () => {
    for (const hex of ["#7b5cff", "#e040fb", "#22d3ee", "#07070b", "#ffffff", "#808080"]) {
      expect(rgbToHex(oklabToRgb(rgbToOklab(hexToRgb(hex))))).toBe(hex);
    }
  });

  it("OKLab del blanco y el negro", () => {
    const white = rgbToOklab([255, 255, 255]);
    expect(white.l).toBeCloseTo(1, 3);
    expect(Math.hypot(white.a, white.b)).toBeLessThan(1e-3);
    expect(rgbToOklab([0, 0, 0]).l).toBeCloseTo(0, 5);
  });

  it("OKLCH fuera de gamut se lleva a sRGB bajando el croma, sin cambiar el tono", () => {
    const out = oklchToHex({ l: 0.7, c: 0.4, h: 150 });
    expect(isHex(out)).toBe(true);
    expect(Math.abs(hexToOklch(out).h - 150)).toBeLessThan(6);
  });

  it("deltaE es 0 para el mismo color y crece con la diferencia", () => {
    const a = rgbToOklab(hexToRgb("#7b5cff"));
    expect(deltaE(a, a)).toBe(0);
    expect(deltaE(a, rgbToOklab(hexToRgb("#7f60ff")))).toBeLessThan(
      deltaE(a, rgbToOklab(hexToRgb("#22d3ee"))),
    );
  });

  it("luminancia y contraste WCAG", () => {
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 5);
    expect(relativeLuminance("#000000")).toBe(0);
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBeCloseTo(1, 5);
  });
});

describe("contraste automático", () => {
  it("aclara un color oscuro sobre el fondo de la app hasta pasar AA", () => {
    const fixed = ensureContrast("#3a1d8a", "#07070b", AA_TEXT);
    expect(contrastRatio(fixed, "#07070b")).toBeGreaterThanOrEqual(AA_TEXT);
    expect(Math.abs(hexToOklch(fixed).h - hexToOklch("#3a1d8a").h)).toBeLessThan(8);
  });

  it("oscurece sobre fondos claros", () => {
    const fixed = ensureContrast("#ffd54f", "#ffffff", AA_TEXT);
    expect(contrastRatio(fixed, "#ffffff")).toBeGreaterThanOrEqual(AA_TEXT);
    expect(hexToOklch(fixed).l).toBeLessThan(hexToOklch("#ffd54f").l);
  });

  it("no toca un color que ya cumple", () => {
    expect(ensureContrast("#22D3EE", "#07070b")).toBe("#22d3ee");
  });

  it("elige texto claro u oscuro según el fondo", () => {
    expect(readableOn("#07070b")).toBe("#f5f5fa");
    expect(readableOn("#ffe066")).toBe("#07070b");
  });
});

describe("gradientes del aura", () => {
  const palette = ["#7b5cff", "#e040fb", "#22d3ee"] as const;

  it("arma el gradiente y las variables CSS", () => {
    expect(auraGradient(palette)).toBe(
      "linear-gradient(135deg, #7b5cff 0%, #e040fb 55%, #22d3ee 100%)",
    );
    expect(auraVars(palette)).toEqual({
      "--aura-1": "#7b5cff",
      "--aura-2": "#e040fb",
      "--aura-3": "#22d3ee",
      "--gradient-aura": auraGradient(palette),
    });
    expect(auraStyle(palette)).toEqual(auraVars(palette));
  });

  it("el halo usa los dos primeros colores con la intensidad pedida", () => {
    const glow = auraGlow(palette, 0.5);
    expect(glow).toContain("#7b5cff 50%");
    expect(glow).toContain("#e040fb 40%");
  });
});
