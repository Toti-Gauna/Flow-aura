import { isBetterRecord, MEMORIA_SIZES, type MemoriaRecord, type MemoriaSizeId } from "./engine";

/** Mejor marca por tamaño de tablero, en este navegador. */
export const MEMORIA_BEST_KEY = "flow-aura:games:memoria";

export type MemoriaBest = Partial<Record<MemoriaSizeId, MemoriaRecord>>;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

const isRecord = (value: unknown): value is MemoriaRecord =>
  typeof value === "object" &&
  value !== null &&
  Number.isFinite((value as MemoriaRecord).moves) &&
  Number.isFinite((value as MemoriaRecord).seconds) &&
  (value as MemoriaRecord).moves > 0 &&
  (value as MemoriaRecord).seconds >= 0;

/** Lo guardado, validado (un valor roto o de otra versión se ignora). */
export function readMemoriaBest(storage: StorageLike | undefined): MemoriaBest {
  if (!storage) return {};
  try {
    const parsed: unknown = JSON.parse(storage.getItem(MEMORIA_BEST_KEY) ?? "{}");
    if (typeof parsed !== "object" || parsed === null) return {};
    const best: MemoriaBest = {};
    for (const { id } of MEMORIA_SIZES) {
      const value = (parsed as Record<string, unknown>)[id];
      if (isRecord(value)) best[id] = { moves: value.moves, seconds: value.seconds };
    }
    return best;
  } catch {
    return {};
  }
}

/** Guarda la marca si mejora la anterior. Devuelve las marcas y si hubo récord. */
export function saveMemoriaRecord(
  storage: StorageLike | undefined,
  size: MemoriaSizeId,
  record: MemoriaRecord,
): { best: MemoriaBest; improved: boolean } {
  const best = readMemoriaBest(storage);
  if (!isBetterRecord(record, best[size] ?? null)) return { best, improved: false };
  const next = { ...best, [size]: record };
  try {
    storage?.setItem(MEMORIA_BEST_KEY, JSON.stringify(next));
  } catch {
    // Sin lugar o en modo privado: la marca vale por esta sesión.
  }
  return { best: next, improved: true };
}
