import { randomInt, sample, shuffle, type Random } from "../random";
import type { GenreNames, TriviaTitle } from "../titles";

/**
 * Trivia: preguntas armadas con los datos del catálogo. Lógica pura con el azar por
 * parámetro. Cada pregunta tiene cuatro opciones y exactamente una correcta: los años de
 * relleno son distintos entre sí y del real; el género de relleno nunca es uno que el título
 * tenga; en "película o serie" solo una opción es del tipo pedido; en la sinopsis, los otros
 * títulos tienen otro nombre.
 */

export type QuestionKind = "year" | "genre" | "type" | "synopsis";

export const QUESTION_KINDS: readonly QuestionKind[] = ["year", "genre", "type", "synopsis"];
export const QUESTIONS_PER_RUN = 10;
export const OPTIONS_PER_QUESTION = 4;
/** Lo que reemplaza al nombre del título dentro de su sinopsis. */
export const NAME_MASK = "▮▮▮▮";

interface QuestionBase {
  /** Estable dentro de la partida ("3:year"). */
  id: string;
  /** Título sobre el que se pregunta (el de la respuesta correcta). */
  slug: string;
  /** Cuatro opciones, ya mezcladas. */
  options: readonly string[];
  /** Índice de la opción correcta. */
  correct: number;
}

export type TriviaQuestion =
  | (QuestionBase & { kind: "year"; name: string })
  | (QuestionBase & { kind: "genre"; name: string })
  /** "¿Cuál de estos títulos es una serie / una película?" */
  | (QuestionBase & { kind: "type"; ask: "movie" | "series" })
  | (QuestionBase & { kind: "synopsis"; synopsis: string });

const norm = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .trim();

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Palabras del nombre que por sí solas delatan el título (4 letras o más). */
function nameWords(name: string): string[] {
  return name.split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 4);
}

/**
 * La sinopsis con el nombre del título tapado: el nombre entero y sus palabras largas, sin
 * distinguir mayúsculas.
 */
export function maskName(synopsis: string, name: string): string {
  let text = synopsis;
  const targets = [name.trim(), ...nameWords(name)].filter(Boolean);
  for (const target of targets) {
    text = text.replace(
      new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(target)}(?![\\p{L}\\p{N}])`, "giu"),
      NAME_MASK,
    );
  }
  // Dos tapas seguidas ("▮▮▮▮ ▮▮▮▮") se leen como una.
  return text.replace(new RegExp(`${NAME_MASK}(\\s+${NAME_MASK})+`, "g"), NAME_MASK);
}

/** Pone la opción correcta entre las de relleno, mezcladas. */
function withOptions(
  right: string,
  wrong: readonly string[],
  random: Random,
): Pick<QuestionBase, "options" | "correct"> {
  const options = shuffle([right, ...wrong], random);
  return { options, correct: options.indexOf(right) };
}

/** Tres años distintos del real y entre sí, cerca (hasta 6 años de diferencia), nunca futuros. */
export function yearDistractors(year: number, random: Random, maxYear = year + 6): number[] {
  const pool: number[] = [];
  for (let delta = -6; delta <= 6; delta++) {
    const candidate = year + delta;
    if (delta !== 0 && candidate <= maxYear) pool.push(candidate);
  }
  return sample(pool, OPTIONS_PER_QUESTION - 1, random);
}

function yearQuestion(title: TriviaTitle, random: Random, maxYear: number): TriviaQuestion | null {
  if (!Number.isFinite(title.year) || title.year < 1900) return null;
  const wrong = yearDistractors(title.year, random, Math.max(maxYear, title.year));
  if (wrong.length < OPTIONS_PER_QUESTION - 1) return null;
  return {
    kind: "year",
    id: "",
    slug: title.slug,
    name: title.name,
    ...withOptions(String(title.year), wrong.map(String), random),
  };
}

function genreQuestion(
  title: TriviaTitle,
  genres: GenreNames,
  random: Random,
): TriviaQuestion | null {
  const own = title.genres.filter((id) => genres[id]);
  if (own.length === 0) return null;
  const ownNames = new Set(own.map((id) => norm(genres[id]!)));
  // De relleno: géneros que el título no tiene (ni por id ni por nombre), sin nombres repetidos.
  const seen = new Set(ownNames);
  const others: string[] = [];
  for (const [id, name] of Object.entries(genres)) {
    const key = norm(name);
    if (title.genres.includes(id) || !key || seen.has(key)) continue;
    seen.add(key);
    others.push(name);
  }
  if (others.length < OPTIONS_PER_QUESTION - 1) return null;
  const right = genres[own[randomInt(random, own.length)]!]!;
  return {
    kind: "genre",
    id: "",
    slug: title.slug,
    name: title.name,
    ...withOptions(right, sample(others, OPTIONS_PER_QUESTION - 1, random), random),
  };
}

/** Otros títulos con nombre distinto al de `title` y distintos entre sí. */
function otherTitles(
  title: TriviaTitle,
  pool: readonly TriviaTitle[],
  accept: (candidate: TriviaTitle) => boolean,
  random: Random,
): TriviaTitle[] {
  const seen = new Set([norm(title.name)]);
  const out: TriviaTitle[] = [];
  for (const candidate of shuffle(pool, random)) {
    const key = norm(candidate.name);
    if (!key || seen.has(key) || !accept(candidate)) continue;
    seen.add(key);
    out.push(candidate);
    if (out.length === OPTIONS_PER_QUESTION - 1) break;
  }
  return out;
}

function typeQuestion(
  title: TriviaTitle,
  pool: readonly TriviaTitle[],
  random: Random,
): TriviaQuestion | null {
  if (title.type !== "movie" && title.type !== "series") return null;
  const opposite = title.type === "movie" ? "series" : "movie";
  const wrong = otherTitles(title, pool, (candidate) => candidate.type === opposite, random);
  if (wrong.length < OPTIONS_PER_QUESTION - 1) return null;
  return {
    kind: "type",
    id: "",
    slug: title.slug,
    ask: title.type,
    ...withOptions(
      title.name,
      wrong.map((candidate) => candidate.name),
      random,
    ),
  };
}

const MIN_SYNOPSIS = 40;

function synopsisQuestion(
  title: TriviaTitle,
  pool: readonly TriviaTitle[],
  random: Random,
): TriviaQuestion | null {
  const synopsis = title.synopsis.trim();
  if (synopsis.length < MIN_SYNOPSIS) return null;
  const masked = maskName(synopsis, title.name);
  // Si la sinopsis nombra a otro título de las opciones, la pregunta se delataría sola.
  const wrong = otherTitles(
    title,
    pool,
    (candidate) => !norm(synopsis).includes(norm(candidate.name)),
    random,
  );
  if (wrong.length < OPTIONS_PER_QUESTION - 1) return null;
  return {
    kind: "synopsis",
    id: "",
    slug: title.slug,
    synopsis: masked,
    ...withOptions(
      title.name,
      wrong.map((candidate) => candidate.name),
      random,
    ),
  };
}

export interface QuizOptions {
  count?: number;
  /** Año tope para los años de relleno (por defecto, el más nuevo del catálogo recibido). */
  maxYear?: number;
}

/**
 * Arma una partida: hasta `count` preguntas, cada una sobre un título distinto, rotando los
 * cuatro tipos (los que no se pueden armar con ese título caen en el siguiente). Con menos
 * de cuatro títulos no hay partida.
 */
export function generateQuiz(
  titles: readonly TriviaTitle[],
  genres: GenreNames,
  random: Random,
  { count = QUESTIONS_PER_RUN, maxYear }: QuizOptions = {},
): TriviaQuestion[] {
  if (titles.length < OPTIONS_PER_QUESTION) return [];
  const top = maxYear ?? Math.max(...titles.map((title) => title.year));
  const order = shuffle(QUESTION_KINDS, random);
  const build = (kind: QuestionKind, title: TriviaTitle): TriviaQuestion | null => {
    switch (kind) {
      case "year":
        return yearQuestion(title, random, top);
      case "genre":
        return genreQuestion(title, genres, random);
      case "type":
        return typeQuestion(title, titles, random);
      case "synopsis":
        return synopsisQuestion(title, titles, random);
    }
  };

  const questions: TriviaQuestion[] = [];
  for (const title of shuffle(titles, random)) {
    if (questions.length === count) break;
    const start = questions.length % order.length;
    for (let step = 0; step < order.length; step++) {
      const kind = order[(start + step) % order.length]!;
      const question = build(kind, title);
      if (question) {
        questions.push({ ...question, id: `${questions.length}:${kind}` });
        break;
      }
    }
  }
  return questions;
}
