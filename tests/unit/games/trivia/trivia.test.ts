import { describe, expect, it } from "vitest";

import { seededRandom } from "@/lib/games/random";
import type { GenreNames, TriviaTitle } from "@/lib/games/titles";
import {
  answerQuestion,
  BASE_POINTS,
  correctCount,
  currentQuestion,
  generateQuiz,
  maskName,
  MAX_SPEED_POINTS,
  maxScore,
  NAME_MASK,
  QUESTION_MS,
  readTriviaBest,
  saveTriviaRecord,
  speedPoints,
  startTrivia,
  streakPoints,
  TRIVIA_BEST_KEY,
  yearDistractors,
  type TriviaQuestion,
} from "@/lib/games/trivia";

const GENRES: GenreNames = {
  accion: "Acción",
  comedia: "Comedia",
  drama: "Drama",
  terror: "Terror",
  "ciencia-ficcion": "Ciencia ficción",
  documental: "Documental",
  romance: "Romance",
};
const GENRE_IDS = Object.keys(GENRES);

const TITLES: TriviaTitle[] = Array.from({ length: 24 }, (_, index) => ({
  slug: `titulo-${index}`,
  name: `Título Número ${index}`,
  year: 2005 + (index % 18),
  type: index % 3 === 0 ? "series" : index % 7 === 6 ? "special" : "movie",
  genres: [GENRE_IDS[index % GENRE_IDS.length]!, GENRE_IDS[(index + 2) % GENRE_IDS.length]!],
  poster: "",
  palette: ["#111111", "#222222", "#333333"],
  synopsis: `En Título Número ${index}, una familia descubre un secreto que cambia todo en la ciudad ${index}.`,
}));
const bySlug = new Map(TITLES.map((title) => [title.slug, title]));
const byName = new Map(TITLES.map((title) => [title.name, title]));

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

/** Cuántas opciones de la pregunta serían correctas según los datos del catálogo. */
function rightOptions(question: TriviaQuestion): number {
  const title = bySlug.get(question.slug)!;
  return question.options.filter((option) => {
    switch (question.kind) {
      case "year":
        return Number(option) === title.year;
      case "genre":
        return title.genres.some((id) => GENRES[id] === option);
      case "type":
        return byName.get(option)!.type === question.ask;
      case "synopsis":
        return option === title.name;
    }
  }).length;
}

describe("preguntas", () => {
  it("arma 10 preguntas con 4 opciones distintas y una sola correcta", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const quiz = generateQuiz(TITLES, GENRES, seededRandom(seed));
      expect(quiz).toHaveLength(10);
      expect(new Set(quiz.map((question) => question.slug)).size).toBe(10);
      expect(new Set(quiz.map((question) => question.id)).size).toBe(10);
      for (const question of quiz) {
        expect(question.options).toHaveLength(4);
        expect(new Set(question.options).size).toBe(4);
        expect(question.correct).toBeGreaterThanOrEqual(0);
        expect(question.correct).toBeLessThan(4);
        expect(rightOptions(question)).toBe(1);
        // La marcada como correcta es la que de verdad lo es.
        const title = bySlug.get(question.slug)!;
        const right = question.options[question.correct]!;
        if (question.kind === "year") expect(right).toBe(String(title.year));
        if (question.kind === "genre") {
          expect(title.genres.map((id) => GENRES[id])).toContain(right);
        }
        if (question.kind === "type" || question.kind === "synopsis") {
          expect(right).toBe(title.name);
        }
      }
    }
  });

  it("es determinista con la misma semilla y usa los cuatro tipos", () => {
    const a = generateQuiz(TITLES, GENRES, seededRandom(5));
    expect(generateQuiz(TITLES, GENRES, seededRandom(5))).toEqual(a);
    expect(generateQuiz(TITLES, GENRES, seededRandom(6))).not.toEqual(a);
    expect(new Set(a.map((question) => question.kind))).toEqual(
      new Set(["year", "genre", "type", "synopsis"]),
    );
  });

  it("los años de relleno son distintos, cercanos y nunca futuros", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const years = yearDistractors(2024, seededRandom(seed), 2025);
      expect(years).toHaveLength(3);
      expect(new Set(years).size).toBe(3);
      expect(years).not.toContain(2024);
      for (const year of years) {
        expect(year).toBeLessThanOrEqual(2025);
        expect(Math.abs(year - 2024)).toBeLessThanOrEqual(6);
      }
    }
  });

  it("la sinopsis no muestra el nombre del título", () => {
    const quiz = Array.from({ length: 20 }, (_, seed) =>
      generateQuiz(TITLES, GENRES, seededRandom(seed + 1)),
    ).flat();
    const synopses = quiz.filter((question) => question.kind === "synopsis");
    expect(synopses.length).toBeGreaterThan(0);
    for (const question of synopses) {
      expect(question.synopsis).toContain(NAME_MASK);
      expect(question.synopsis).not.toMatch(/Título|Número/);
    }
  });

  it("tapa el nombre sin importar mayúsculas y sus palabras largas", () => {
    expect(maskName("DISTRITO NEÓN arde. En el distrito, nadie duerme.", "Distrito Neón")).toBe(
      `${NAME_MASK} arde. En el ${NAME_MASK}, nadie duerme.`,
    );
    expect(maskName("El mar y la marea suben.", "Mar")).toBe(`El ${NAME_MASK} y la marea suben.`);
    expect(maskName("¿Qué pasó (ayer)?", "Qué pasó (ayer)")).not.toContain("ayer");
  });

  it("sin datos para un tipo de pregunta, usa otro", () => {
    const onlyMovies = TITLES.map((title) => ({ ...title, type: "movie" as const, synopsis: "" }));
    const quiz = generateQuiz(onlyMovies, {}, seededRandom(3));
    expect(quiz).toHaveLength(10);
    expect(quiz.every((question) => question.kind === "year")).toBe(true);
  });

  it("un género con el mismo nombre que uno del título no va de relleno", () => {
    const genres: GenreNames = { a: "Drama", b: "drama", c: "Comedia", d: "Terror", e: "Acción" };
    const titles = TITLES.map((title) => ({ ...title, genres: ["a"], synopsis: "" }));
    for (let seed = 1; seed <= 30; seed++) {
      for (const question of generateQuiz(titles, genres, seededRandom(seed))) {
        if (question.kind !== "genre") continue;
        expect(question.options.filter((option) => option.toLowerCase() === "drama")).toHaveLength(
          1,
        );
      }
    }
  });

  it("con menos de cuatro títulos no hay partida", () => {
    expect(generateQuiz(TITLES.slice(0, 3), GENRES, seededRandom(1))).toEqual([]);
  });
});

describe("puntaje", () => {
  const quiz = generateQuiz(TITLES, GENRES, seededRandom(9));
  const right = (state: ReturnType<typeof startTrivia>) => currentQuestion(state)!.correct;
  const wrong = (state: ReturnType<typeof startTrivia>) => (right(state) + 1) % 4;

  it("puntos por rapidez y por racha", () => {
    expect(speedPoints(QUESTION_MS)).toBe(MAX_SPEED_POINTS);
    expect(speedPoints(QUESTION_MS / 2)).toBe(50);
    expect(speedPoints(0)).toBe(0);
    expect(speedPoints(-50)).toBe(0);
    expect(speedPoints(QUESTION_MS * 3)).toBe(MAX_SPEED_POINTS);
    expect(streakPoints(1)).toBe(0);
    expect(streakPoints(2)).toBe(25);
    expect(streakPoints(3)).toBe(50);
    expect(streakPoints(40)).toBe(100);
  });

  it("acertar suma base + rapidez + racha; errar corta la racha y no suma", () => {
    let state = startTrivia(quiz);
    state = answerQuestion(state, right(state), QUESTION_MS);
    expect(state.score).toBe(BASE_POINTS + MAX_SPEED_POINTS);
    state = answerQuestion(state, right(state), 0);
    expect(state.answers[1]).toMatchObject({ correct: true, points: 125, speed: 0 });
    expect(state.streak).toBe(2);
    state = answerQuestion(state, wrong(state), QUESTION_MS);
    expect(state.answers[2]).toMatchObject({ correct: false, points: 0 });
    expect(state.streak).toBe(0);
    expect(state.bestStreak).toBe(2);
    state = answerQuestion(state, null, 0);
    expect(state.answers[3]).toMatchObject({ choice: null, correct: false, points: 0 });
    expect(state.score).toBe(325);
    expect(correctCount(state)).toBe(2);
  });

  it("termina después de la última pregunta y ya no acepta respuestas", () => {
    let state = startTrivia(quiz);
    while (state.status === "playing") state = answerQuestion(state, right(state), QUESTION_MS);
    expect(state.answers).toHaveLength(10);
    expect(state.score).toBe(maxScore(10));
    expect(currentQuestion(state)).toBeUndefined();
    expect(answerQuestion(state, 0, 1000)).toBe(state);
  });

  it("una partida sin preguntas arranca terminada", () => {
    expect(startTrivia([]).status).toBe("finished");
  });

  it("guarda el mejor puntaje", () => {
    const storage = memoryStorage();
    expect(readTriviaBest(storage)).toBeNull();
    expect(saveTriviaRecord(storage, { score: 900, correct: 6, total: 10 }).improved).toBe(true);
    expect(saveTriviaRecord(storage, { score: 700, correct: 7, total: 10 })).toEqual({
      best: { score: 900, correct: 6, total: 10 },
      improved: false,
    });
    expect(saveTriviaRecord(storage, { score: 1200, correct: 8, total: 10 }).improved).toBe(true);
    expect(readTriviaBest(storage)).toEqual({ score: 1200, correct: 8, total: 10 });
    expect(readTriviaBest(memoryStorage({ [TRIVIA_BEST_KEY]: "nope" }))).toBeNull();
    expect(readTriviaBest(memoryStorage({ [TRIVIA_BEST_KEY]: '{"score":-1}' }))).toBeNull();
  });
});
