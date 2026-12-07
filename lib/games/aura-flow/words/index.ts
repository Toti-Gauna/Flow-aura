import { randomInt, type Seed } from "../random";

export type Difficulty = 1 | 2 | 3;

export interface Word {
  id: string;
  text: string;
  category: string;
  difficulty: Difficulty;
  /** Otras formas que cuentan como acierto (regionalismos, sinónimos). */
  synonyms?: readonly string[];
  /** Alcohol, armas, violencia, muerte: nunca en partidas Kids. */
  sensitive?: boolean;
}

/**
 * Elige una palabra por dificultad pedida, sin repetir dentro de la elección y evitando
 * las ya usadas en la sala. Si se agotan, vuelve a permitir las usadas.
 */
export function pickWordOptions(
  words: readonly Word[],
  usedIds: readonly string[],
  difficulties: readonly Difficulty[],
  seed: Seed,
): [options: Word[], next: Seed] {
  if (words.length === 0) throw new Error("La lista de palabras está vacía");
  const used = new Set(usedIds);
  const options: Word[] = [];
  let current = seed;

  for (const difficulty of difficulties) {
    const taken = new Set(options.map((w) => w.id));
    const tiers = [
      words.filter((w) => w.difficulty === difficulty && !used.has(w.id) && !taken.has(w.id)),
      words.filter((w) => !used.has(w.id) && !taken.has(w.id)),
      words.filter((w) => !taken.has(w.id)),
    ];
    const pool = tiers.find((tier) => tier.length > 0);
    if (!pool) break;
    const [index, next] = randomInt(current, pool.length);
    current = next;
    options.push(pool[index]!);
  }
  return [options, current];
}

/** Reemplazo para "pasar": misma dificultad, distinta de la actual y, si se puede, no usada. */
export function pickReplacement(
  words: readonly Word[],
  usedIds: readonly string[],
  current: Word,
  seed: Seed,
): [word: Word, next: Seed] {
  const [options, next] = pickWordOptions(
    words.filter((w) => w.id !== current.id),
    [...usedIds, current.id],
    [current.difficulty],
    seed,
  );
  return [options[0] ?? current, next];
}
