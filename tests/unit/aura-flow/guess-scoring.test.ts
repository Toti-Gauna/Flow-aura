import { describe, expect, it } from "vitest";

import { editDistance, judgeGuess, normalizeGuess } from "@/lib/games/aura-flow/guess";
import {
  comboMultiplier,
  roundMaxPoints,
  scoreSolvedRound,
  starsFor,
} from "@/lib/games/aura-flow/scoring";

describe("adivinanza", () => {
  it("normaliza tildes, mayúsculas, signos y espacios", () => {
    expect(normalizeGuess("  ¡Árbol!  ")).toBe("arbol");
    expect(normalizeGuess("Dulce   de-Leche")).toBe("dulce de leche");
    expect(normalizeGuess("PINGÜINO")).toBe("pinguino");
  });

  it.each([
    ["arbol", "árbol", "correct"],
    ["Dulce de leche", "dulce de leche", "correct"],
    ["dulcedeleche", "dulce de leche", "correct"],
    ["pinguno", "pingüino", "near"],
    ["helicotero", "helicóptero", "near"],
    ["gata", "gato", "near"],
    ["sal", "sol", "miss"],
    ["perro", "gato", "miss"],
    ["", "gato", "miss"],
  ] as const)("'%s' contra '%s' → %s", (guess, answer, verdict) => {
    expect(judgeGuess(guess, answer)).toBe(verdict);
  });

  it("ignora artículos iniciales y acepta singular o plural simple", () => {
    expect(normalizeGuess("El Auto")).toBe("auto");
    expect(normalizeGuess("la")).toBe("la");
    expect(judgeGuess("unos gatos", "gato")).toBe("correct");
    expect(judgeGuess("camiones", "camión")).toBe("correct");
    expect(judgeGuess("lápices", "lápiz")).toBe("correct");
    expect(judgeGuess("las empanadas", "empanada")).toBe("correct");
    expect(judgeGuess("tormentas eléctricas", "tormenta eléctrica")).toBe("correct");
    expect(judgeGuess("so", "sol")).toBe("miss");
  });

  it("acepta los sinónimos de la palabra, también con su plural", () => {
    const colectivo = ["colectivo", "bondi", "ómnibus", "micro"];
    expect(judgeGuess("bondi", colectivo)).toBe("correct");
    expect(judgeGuess("los micros", colectivo)).toBe("correct");
    expect(judgeGuess("omnibus", colectivo)).toBe("correct");
    expect(judgeGuess("bondy", colectivo)).toBe("near");
    expect(judgeGuess("tren", colectivo)).toBe("miss");
  });

  it("calcula la distancia de edición con corte temprano", () => {
    expect(editDistance("kitten", "sitting")).toBe(3);
    expect(editDistance("abc", "abc")).toBe(0);
    expect(editDistance("abcdef", "uvwxyz", 2)).toBe(3);
  });
});

describe("puntaje de equipo", () => {
  const base = { difficulty: 2 as const, totalMs: 75_000, combo: 0, hintsUsed: 0, passed: false };

  it("suma base + bonus por tiempo restante", () => {
    expect(scoreSolvedRound({ ...base, remainingMs: 75_000 })).toBe(225);
    expect(scoreSolvedRound({ ...base, remainingMs: 0 })).toBe(150);
  });

  it("aplica combo (con tope ×2), pistas y pasar", () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(2)).toBe(1.5);
    expect(comboMultiplier(10)).toBe(2);
    expect(scoreSolvedRound({ ...base, remainingMs: 0, combo: 4 })).toBe(300);
    expect(scoreSolvedRound({ ...base, remainingMs: 0, hintsUsed: 2 })).toBe(90);
    expect(scoreSolvedRound({ ...base, remainingMs: 0, passed: true })).toBe(75);
  });

  it("da estrellas al 50 %, 75 % y 100 % del Aura de referencia", () => {
    expect(roundMaxPoints(1)).toBe(150);
    expect(starsFor(0, 0)).toBe(0);
    expect(starsFor(49, 100)).toBe(0);
    expect(starsFor(50, 100)).toBe(1);
    expect(starsFor(75, 100)).toBe(2);
    expect(starsFor(130, 100)).toBe(3);
  });
});
