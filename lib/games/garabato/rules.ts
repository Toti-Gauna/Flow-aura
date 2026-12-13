/**
 * Reglas de Garabato que no dependen de la sala: puntaje, pistas y la palabra a medias.
 * Funciones puras.
 */

/** Tiempo para elegir palabra (ms). Si no se elige, sale la primera. */
export const CHOOSE_MS = 15_000;
/** Cuánto se muestra la palabra al final del turno (ms). */
export const REVEAL_MS = 6_000;

/** Puntos por adivinar: de 100 (al final) a 500 (enseguida), más 50 por ser la primera persona. */
export function guessPoints(leftMs: number, totalMs: number, first: boolean): number {
  const ratio = totalMs > 0 ? Math.min(1, Math.max(0, leftMs / totalMs)) : 0;
  return 100 + Math.round(400 * ratio) + (first ? 50 : 0);
}

/** Quien dibuja suma por cada persona que adivinó, y un extra si adivinaron todas. */
export const DRAWER_PER_GUESS = 80;
export const DRAWER_ALL_BONUS = 120;

export function drawerPoints(guessed: number, guessers: number): number {
  if (guessed <= 0) return 0;
  return guessed * DRAWER_PER_GUESS + (guessers > 0 && guessed >= guessers ? DRAWER_ALL_BONUS : 0);
}

const LETTER = /\p{L}|\p{N}/u;

/** Posiciones de la palabra que son letras (lo demás, espacios y guiones, se ve siempre). */
export function letterPositions(word: string): number[] {
  const out: number[] = [];
  [...word].forEach((char, i) => {
    if (LETTER.test(char)) out.push(i);
  });
  return out;
}

/** Cuántas letras se regalan como mucho: ninguna en palabras cortas, hasta un tercio. */
export function maxHints(word: string): number {
  const letters = letterPositions(word).length;
  return letters < 4 ? 0 : Math.min(3, Math.floor(letters / 3));
}

/** En qué momentos del turno (ms desde que empieza) se regala cada letra: entre el 45 % y el 85 %. */
export function hintMoments(word: string, totalMs: number): number[] {
  const max = maxHints(word);
  const out: number[] = [];
  for (let i = 0; i < max; i++) {
    const at = max === 1 ? 0.6 : 0.45 + (0.4 * i) / (max - 1);
    out.push(Math.round(totalMs * at));
  }
  return out;
}

/** Elige la próxima letra a mostrar (una que siga oculta). `random`: de 0 a 1. */
export function nextHint(
  word: string,
  revealed: ReadonlySet<number>,
  random: () => number,
): number | null {
  const hidden = letterPositions(word).filter((i) => !revealed.has(i));
  if (hidden.length <= 1) return null;
  return hidden[Math.min(hidden.length - 1, Math.floor(random() * hidden.length))] ?? null;
}

/** La palabra como se le muestra a quien adivina: letras ocultas en `null`. */
export function maskWord(word: string, revealed: ReadonlySet<number>): (string | null)[] {
  return [...word].map((char, i) => (LETTER.test(char) && !revealed.has(i) ? null : char));
}
