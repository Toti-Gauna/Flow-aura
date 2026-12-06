/**
 * Comparación de intentos (versión G1): normalización básica, coincidencia exacta y
 * detección de "¡Casi!" por distancia de edición. La fase G4 suma sinónimos,
 * plurales, artículos y variantes regionales.
 */

export type GuessVerdict = "correct" | "near" | "miss";

/** Minúsculas, sin tildes ni signos, espacios simples. */
export function normalizeGuess(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Distancia de Levenshtein con corte temprano: devuelve `max + 1` si la supera. */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
      current.push(value);
      rowMin = Math.min(rowMin, value);
    }
    if (rowMin > max) return max + 1;
    previous = current;
  }
  return previous[b.length]!;
}

/** Tolerancia para "¡Casi!": nada en palabras cortas, 1 en medianas, 2 en largas. */
function nearTolerance(length: number): number {
  if (length < 4) return 0;
  if (length < 8) return 1;
  return 2;
}

export function judgeGuess(guess: string, answer: string): GuessVerdict {
  const g = normalizeGuess(guess);
  const a = normalizeGuess(answer);
  if (!g) return "miss";
  if (g === a || g.replaceAll(" ", "") === a.replaceAll(" ", "")) return "correct";
  const tolerance = nearTolerance(a.length);
  if (tolerance === 0) return "miss";
  return editDistance(g, a, tolerance) <= tolerance ? "near" : "miss";
}
