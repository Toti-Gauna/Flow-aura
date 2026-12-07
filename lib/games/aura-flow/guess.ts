/**
 * Comparación de intentos. Normaliza (minúsculas, sin tildes ni signos, sin artículos al
 * inicio) y acepta la palabra, cualquiera de sus sinónimos y el singular o plural simple.
 * Un intento a 1 o 2 letras de distancia (según el largo) es "¡Casi!"; las palabras de
 * menos de 4 letras exigen coincidencia exacta.
 */

export type GuessVerdict = "correct" | "near" | "miss";

/** Artículos que se ignoran al principio del intento ("un auto" = "auto"). */
const LEADING_ARTICLES = new Set(["el", "la", "los", "las", "lo", "un", "una", "unos", "unas"]);

/** Minúsculas, sin tildes ni signos, espacios simples y sin artículos iniciales. */
export function normalizeGuess(text: string): string {
  const tokens = text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  while (tokens.length > 1 && LEADING_ARTICLES.has(tokens[0]!)) tokens.shift();
  return tokens.join(" ");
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

/** Singular y plural simple del español: gato/gatos, camión/camiones, lápiz/lápices. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < 3) return false;
  if (long === `${short}s` || long === `${short}es`) return true;
  return short.endsWith("z") && long === `${short.slice(0, -1)}ces`;
}

function samePhrase(guess: string, answer: string): boolean {
  if (guess.replaceAll(" ", "") === answer.replaceAll(" ", "")) return true;
  const g = guess.split(" ");
  const a = answer.split(" ");
  return g.length === a.length && g.every((word, i) => sameWord(word, a[i]!));
}

/** Tolerancia para "¡Casi!": nada en palabras cortas, 1 en medianas, 2 en largas. */
function nearTolerance(length: number): number {
  if (length < 4) return 0;
  if (length < 8) return 1;
  return 2;
}

/** `answers`: la palabra y sus sinónimos aceptados. */
export function judgeGuess(guess: string, answers: string | readonly string[]): GuessVerdict {
  const g = normalizeGuess(guess);
  if (!g) return "miss";
  const accepted = (typeof answers === "string" ? [answers] : answers)
    .map(normalizeGuess)
    .filter(Boolean);
  if (accepted.some((answer) => samePhrase(g, answer))) return "correct";
  const near = accepted.some((answer) => {
    const tolerance = nearTolerance(answer.length);
    return tolerance > 0 && editDistance(g, answer, tolerance) <= tolerance;
  });
  return near ? "near" : "miss";
}
