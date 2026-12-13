import { describe, expect, it } from "vitest";

import { isNumberToken, parseDuration, parseNumber } from "@/lib/voice";

const words = (text: string) => text.split(" ");

describe("parseNumber", () => {
  it.each<[string, number]>([
    ["10", 10],
    ["cero", 0],
    ["uno", 1],
    ["quince", 15],
    ["dieciseis", 16],
    ["veintidos", 22],
    ["treinta", 30],
    ["treinta y cinco", 35],
    ["noventa y nueve", 99],
    ["cien", 100],
    ["ciento veinte", 120],
  ])("es: %s → %i", (text, value) => {
    expect(parseNumber(words(text), "es")).toBe(value);
  });

  it.each<[string, number]>([
    ["7", 7],
    ["one", 1],
    ["twelve", 12],
    ["twenty", 20],
    ["twenty five", 25],
    ["ninety nine", 99],
    ["a hundred", 100],
    ["one hundred and five", 105],
    ["two hundred", 200],
  ])("en: %s → %i", (text, value) => {
    expect(parseNumber(words(text), "en")).toBe(value);
  });

  it("null si no es un número", () => {
    expect(parseNumber([], "es")).toBeNull();
    expect(parseNumber(["muchos"], "es")).toBeNull();
    expect(parseNumber(["diez", "cosas"], "es")).toBeNull();
    // Cada idioma con sus palabras.
    expect(parseNumber(["ten"], "es")).toBeNull();
    expect(parseNumber(["diez"], "en")).toBeNull();
  });
});

describe("parseDuration", () => {
  it.each<[string, number]>([
    ["10 segundos", 10],
    ["diez segundos", 10],
    ["un segundo", 1],
    ["30 seg", 30],
    ["30s", 30],
    ["2min", 120],
    ["un minuto", 60],
    ["2 minutos", 120],
    ["un minuto y medio", 90],
    ["dos minutos y medio", 150],
    ["medio minuto", 30],
    ["1 minuto 30 segundos", 90],
    ["un minuto y treinta segundos", 90],
    ["una hora", 3600],
    // Sin unidad, son segundos.
    ["45", 45],
    ["adelantar treinta y cinco", 35],
  ])("es: %s → %i s", (text, seconds) => {
    expect(parseDuration(words(text), "es")).toBe(seconds);
  });

  it.each<[string, number]>([
    ["10 seconds", 10],
    ["ten seconds", 10],
    ["a second", 1],
    ["a minute", 60],
    ["two minutes", 120],
    ["a minute and a half", 90],
    ["half a minute", 30],
    ["1 minute 30 seconds", 90],
    ["one minute and thirty seconds", 90],
    ["an hour", 3600],
    ["forward 45", 45],
  ])("en: %s → %i s", (text, seconds) => {
    expect(parseDuration(words(text), "en")).toBe(seconds);
  });

  it("null si la frase no trae una duración", () => {
    expect(parseDuration(words("adelantar"), "es")).toBeNull();
    expect(parseDuration(words("adelantar un poco"), "es")).toBeNull();
    expect(parseDuration(words("skip a bit"), "en")).toBeNull();
    expect(parseDuration([], "en")).toBeNull();
  });
});

describe("isNumberToken", () => {
  it("cifras, palabras de número, unidades y conectores", () => {
    for (const token of ["10", "30s", "veinte", "y", "medio", "minutos"]) {
      expect(isNumberToken(token, "es")).toBe(true);
    }
    for (const token of ["twenty", "and", "half", "seconds"]) {
      expect(isNumberToken(token, "en")).toBe(true);
    }
    expect(isNumberToken("pelicula", "es")).toBe(false);
    expect(isNumberToken("movie", "en")).toBe(false);
  });
});
