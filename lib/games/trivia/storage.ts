/** Mejor partida de Trivia en este navegador. */
export const TRIVIA_BEST_KEY = "flow-aura:games:trivia";

export interface TriviaRecord {
  score: number;
  correct: number;
  total: number;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export function readTriviaBest(storage: StorageLike | undefined): TriviaRecord | null {
  if (!storage) return null;
  try {
    const parsed: unknown = JSON.parse(storage.getItem(TRIVIA_BEST_KEY) ?? "null");
    if (typeof parsed !== "object" || parsed === null) return null;
    const { score, correct, total } = parsed as Record<string, unknown>;
    if (
      typeof score !== "number" ||
      typeof correct !== "number" ||
      typeof total !== "number" ||
      !Number.isFinite(score) ||
      score < 0 ||
      correct < 0 ||
      total <= 0 ||
      correct > total
    ) {
      return null;
    }
    return { score, correct, total };
  } catch {
    return null;
  }
}

/** Guarda la partida si supera el mejor puntaje. Devuelve el mejor y si hubo récord. */
export function saveTriviaRecord(
  storage: StorageLike | undefined,
  record: TriviaRecord,
): { best: TriviaRecord; improved: boolean } {
  const best = readTriviaBest(storage);
  if (best && best.score >= record.score) return { best, improved: false };
  try {
    storage?.setItem(TRIVIA_BEST_KEY, JSON.stringify(record));
  } catch {
    // Sin lugar o en modo privado: el récord vale por esta sesión.
  }
  return { best: record, improved: record.score > 0 };
}
