import type { Locale } from "@/lib/i18n/locales";

import { QUESTIONS_EN } from "./questions.en";
import { QUESTIONS_ES } from "./questions.es";

/** Categorías de Sabelotodo (claves; los nombres visibles están en el copy de la pantalla). */
export const CATEGORIES = [
  "cine",
  "ciencia",
  "geografia",
  "deportes",
  "musica",
  "naturaleza",
  "historia",
  "latam",
] as const;
export type Category = (typeof CATEGORIES)[number];
export const isCategory = (value: unknown): value is Category =>
  typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);

/** [pregunta, correcta, distractor, distractor, distractor]: la correcta SIEMPRE va primera. */
export type QuestionText = readonly [string, string, string, string, string];
export type QuestionBank = Readonly<Record<Category, readonly QuestionText[]>>;

export interface Question {
  category: Category;
  text: Readonly<Record<Locale, QuestionText>>;
}

/** El banco aplanado: el índice de acá es el id de la pregunta. */
export const QUESTIONS: readonly Question[] = CATEGORIES.flatMap((category) =>
  QUESTIONS_ES[category].map((es, index) => ({
    category,
    text: { es, en: QUESTIONS_EN[category][index] ?? es },
  })),
);
