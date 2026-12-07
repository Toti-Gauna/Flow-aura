import { normalizeGuess, samePhrase } from "../guess";
import { WordPackSchema, type WordPack } from "./schema";

/**
 * Validación de packs (`pnpm words:check`): formato, mínimos de contenido, duplicados,
 * tildes consistentes y que ningún sinónimo choque con otra palabra del mismo pack.
 */

export interface PackRules {
  minWords: number;
  minCategories: number;
}

export interface PackIssue {
  pack: string;
  word?: string;
  message: string;
}

/** Mínimos del prompt: 600 palabras en 12 categorías (es-AR), 300 en en y pt-BR. */
export const PACK_RULES: Record<string, PackRules> = {
  "es-AR": { minWords: 600, minCategories: 12 },
  en: { minWords: 300, minCategories: 12 },
  "pt-BR": { minWords: 300, minCategories: 12 },
  "kids-es-AR": { minWords: 150, minCategories: 6 },
};

/** Sin tildes ni mayúsculas: "Árbol" y "arbol" son la misma palabra mal escrita. */
const fold = (text: string) => normalizeGuess(text, false);

export function validatePack(raw: unknown, rules?: PackRules): PackIssue[] {
  const parsed = WordPackSchema.safeParse(raw);
  const name = (raw as { id?: string } | null)?.id ?? "?";
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => ({
      pack: name,
      message: `${issue.path.join(".")}: ${issue.message}`,
    }));
  }
  const pack: WordPack = parsed.data;
  const issues: PackIssue[] = [];
  const add = (message: string, word?: string) => issues.push({ pack: pack.id, word, message });

  if (rules) {
    if (pack.palabras.length < rules.minWords) {
      add(`tiene ${pack.palabras.length} palabras; el mínimo es ${rules.minWords}`);
    }
    const categories = new Set(pack.palabras.map((w) => w.categoria));
    if (categories.size < rules.minCategories) {
      add(`tiene ${categories.size} categorías; el mínimo es ${rules.minCategories}`);
    }
  }

  const ids = new Set<string>();
  for (const word of pack.palabras) {
    if (ids.has(word.id)) add(`id repetido ${word.id}`, word.texto);
    ids.add(word.id);
    if (pack.kids && word.sensible) add("palabra sensible en un pack Kids", word.texto);
    if (word.texto !== word.texto.trim() || /\s{2,}/.test(word.texto)) {
      add("espacios de más", word.texto);
    }
    if (
      word.texto !== word.texto.toLocaleLowerCase(pack.idioma) &&
      !/^[A-Z]{2,}$/.test(word.texto)
    ) {
      add("va en minúsculas", word.texto);
    }
    const own = new Set<string>();
    for (const synonym of word.sinonimos) {
      const key = fold(synonym);
      if (key === fold(word.texto) || own.has(key))
        add(`sinónimo repetido "${synonym}"`, word.texto);
      own.add(key);
    }
  }

  // Duplicados y tildes: dos entradas iguales sin tildes son la misma palabra (o una mal escrita).
  const byFolded = new Map<string, string>();
  for (const word of pack.palabras) {
    const key = fold(word.texto);
    const previous = byFolded.get(key);
    if (previous !== undefined) {
      add(
        previous === word.texto ? "palabra duplicada" : `tildes inconsistentes con "${previous}"`,
        word.texto,
      );
    } else {
      byFolded.set(key, word.texto);
    }
  }

  // Un sinónimo (o la palabra) no puede ser la respuesta correcta de otra entrada del pack.
  const forms = pack.palabras.map((word) => ({
    word,
    answers: [word.texto, ...word.sinonimos].map((form) => normalizeGuess(form)),
  }));
  for (let i = 0; i < forms.length; i++) {
    for (let j = i + 1; j < forms.length; j++) {
      const a = forms[i]!;
      const b = forms[j]!;
      const clash = a.answers.find((x) => b.answers.some((y) => samePhrase(x, y)));
      if (clash !== undefined && fold(a.word.texto) !== fold(b.word.texto)) {
        add(`"${clash}" también acierta "${b.word.texto}"`, a.word.texto);
      }
    }
  }
  return issues;
}
