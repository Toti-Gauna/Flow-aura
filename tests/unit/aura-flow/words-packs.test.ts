import { describe, expect, it } from "vitest";

import { judgeGuess } from "@/lib/games/aura-flow/guess";
import { WORD_PACKS, wordsForSettings } from "@/lib/games/aura-flow/words/packs";
import type { WordPack } from "@/lib/games/aura-flow/words/schema";
import { PACK_RULES, validatePack } from "@/lib/games/aura-flow/words/validate";

let nextId = 0;
const word = (texto: string, extra: Partial<WordPack["palabras"][number]> = {}) => ({
  id: `t:w${++nextId}`,
  texto,
  categoria: "animales",
  dificultad: 1 as const,
  sinonimos: [],
  sensible: false,
  ...extra,
});

const pack = (palabras: WordPack["palabras"], kids = false): WordPack => ({
  id: "test",
  idioma: "es-AR",
  nombre: "Test",
  kids,
  palabras,
});

describe("packs de palabras", () => {
  it.each(WORD_PACKS.map((p) => [p.id, p] as const))("%s pasa words:check", (id, p) => {
    expect(validatePack(p, PACK_RULES[id])).toEqual([]);
  });

  it("es-AR trae lo local y sus sinónimos", () => {
    const words = wordsForSettings({ language: "es-AR", kidsMode: false });
    const texts = new Set(words.map((w) => w.text));
    for (const local of ["mate", "asado", "colectivo", "alfajor", "ñoquis"])
      expect(texts.has(local)).toBe(true);
    const bondi = words.find((w) => w.text === "colectivo")!;
    expect(judgeGuess("el bondi", [bondi.text, ...(bondi.synonyms ?? [])])).toBe("correct");
  });

  it("Kids no tiene palabras sensibles ni conceptos abstractos, en ningún idioma", () => {
    for (const language of ["es-AR", "en", "pt-BR"] as const) {
      const words = wordsForSettings({ language, kidsMode: true });
      expect(words.length).toBeGreaterThan(150);
      expect(words.some((w) => w.sensitive)).toBe(false);
      expect(words.some((w) => ["conceptos", "ideas", "ideias"].includes(w.category))).toBe(false);
    }
    const adult = wordsForSettings({ language: "es-AR", kidsMode: false });
    expect(adult.some((w) => w.sensitive)).toBe(true);
  });

  it("cada idioma usa su pack", () => {
    expect(wordsForSettings({ language: "en", kidsMode: false })[0]!.id).toMatch(/^en:/);
    expect(wordsForSettings({ language: "pt-BR", kidsMode: false })[0]!.id).toMatch(/^pt-br:/);
  });
});

describe("validación de packs", () => {
  it("detecta duplicados, tildes inconsistentes y sinónimos que chocan", () => {
    const issues = validatePack(
      pack([
        word("árbol"),
        word("arbol"),
        word("gato"),
        word("gato"),
        word("auto", { sinonimos: ["coche"] }),
        word("coches"),
      ]),
    ).map((issue) => issue.message);
    expect(issues).toContain('tildes inconsistentes con "árbol"');
    expect(issues).toContain("palabra duplicada");
    expect(issues).toContain('"coche" también acierta "coches"');
  });

  it("exige mínimos, minúsculas y nada sensible en Kids", () => {
    const issues = validatePack(pack([word("Perro"), word("vino", { sensible: true })], true), {
      minWords: 3,
      minCategories: 2,
    }).map((issue) => issue.message);
    expect(issues).toContain("tiene 2 palabras; el mínimo es 3");
    expect(issues).toContain("tiene 1 categorías; el mínimo es 2");
    expect(issues).toContain("va en minúsculas");
    expect(issues).toContain("palabra sensible en un pack Kids");
  });

  it("rechaza el formato inválido", () => {
    expect(validatePack({ id: "x", idioma: "fr" })).not.toEqual([]);
  });
});

describe("adivinanza en inglés y portugués", () => {
  it("ignora artículos y acepta plurales simples", () => {
    expect(judgeGuess("the cat", "cat")).toBe("correct");
    expect(judgeGuess("an apple", "apple")).toBe("correct");
    expect(judgeGuess("cities", "city")).toBe("correct");
    expect(judgeGuess("o gato", "gato")).toBe("correct");
    expect(judgeGuess("os leões", "leão")).toBe("correct");
    expect(judgeGuess("animais", "animal")).toBe("correct");
    expect(judgeGuess("trens", "trem")).toBe("correct");
    // "as" sola sigue siendo una respuesta (la carta), no un artículo.
    expect(judgeGuess("as", "as")).toBe("correct");
  });
});
