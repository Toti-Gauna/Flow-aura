import type { Settings } from "../protocol";
import type { Word } from "./index";
import en from "./packs/en.json";
import esAR from "./packs/es-AR.json";
import kidsEsAR from "./packs/kids-es-AR.json";
import ptBR from "./packs/pt-BR.json";
import type { WordPack } from "./schema";

/**
 * Packs de palabras del juego. Originales: no salen de listas de otros juegos.
 *
 * - Base por idioma: es-AR (600+ en 12 categorías), en y pt-BR (300+ cada uno).
 * - Kids (es-AR): sin conceptos abstractos ni temas sensibles. En en y pt-BR, el modo Kids usa
 *   el pack base sin palabras sensibles ni conceptos, dificultad 1 y 2.
 */

export const WORD_PACKS: readonly WordPack[] = [
  esAR as WordPack,
  en as WordPack,
  ptBR as WordPack,
  kidsEsAR as WordPack,
];

const ABSTRACT_CATEGORIES = new Set(["conceptos", "ideas", "ideias"]);

export function packToWords(pack: WordPack): Word[] {
  return pack.palabras.map((word) => ({
    id: word.id,
    text: word.texto,
    category: word.categoria,
    difficulty: word.dificultad,
    ...(word.sinonimos.length > 0 ? { synonyms: word.sinonimos } : {}),
    ...(word.sensible ? { sensitive: true } : {}),
  }));
}

const cache = new Map<string, readonly Word[]>();

/** Palabras de una partida según el idioma y el modo Kids (siempre sin palabras sensibles). */
export function wordsForSettings(
  settings: Pick<Settings, "language" | "kidsMode">,
): readonly Word[] {
  const key = `${settings.language}:${settings.kidsMode ? "kids" : "base"}`;
  const cached = cache.get(key);
  if (cached) return cached;
  let words: readonly Word[];
  const kidsPack = WORD_PACKS.find((p) => p.kids && p.idioma === settings.language);
  const base = WORD_PACKS.find((p) => !p.kids && p.idioma === settings.language) ?? WORD_PACKS[0]!;
  if (!settings.kidsMode) {
    words = packToWords(base);
  } else if (kidsPack) {
    words = packToWords(kidsPack).filter((word) => !word.sensitive);
  } else {
    words = packToWords(base).filter(
      (word) => !word.sensitive && word.difficulty <= 2 && !ABSTRACT_CATEGORIES.has(word.category),
    );
  }
  cache.set(key, words);
  return words;
}
