import type { Category } from "@/lib/games/sabelotodo/bank";
import { defineCopy } from "@/lib/i18n/copy";

/** Lo que comparten la tele y el celular de Sabelotodo: opciones (color + forma + letra) y textos. */

export const LETTERS = ["A", "B", "C", "D"] as const;

/** Cada opción tiene color Y forma: se distingue sin depender del color. */
export const OPTION_COLORS = ["#a78bfa", "#2dd4bf", "#fbbf24", "#fb7185"] as const;

const SHAPES = [
  // Círculo, triángulo, cuadrado, estrella.
  <circle key="a" cx="12" cy="12" r="9" />,
  <path key="b" d="M12 3.5 21.5 20h-19z" />,
  <rect key="c" x="4" y="4" width="16" height="16" rx="2.5" />,
  <path
    key="d"
    d="m12 2.5 2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z"
  />,
];

export function Shape({ index, className }: { index: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden fill="currentColor" className={className}>
      {SHAPES[index % 4]}
    </svg>
  );
}

export const CATEGORY_COLORS: Record<Category, string> = {
  cine: "#f472b6",
  ciencia: "#38bdf8",
  geografia: "#34d399",
  deportes: "#fb923c",
  musica: "#c084fc",
  naturaleza: "#a3e635",
  historia: "#fbbf24",
  latam: "#60a5fa",
};

export const copy = defineCopy({
  es: {
    title: "Sabelotodo",
    pitch:
      "El quiz del living: la pregunta sale en la tele y cada uno contesta desde su celular. Más rápido, más puntos.",
    count: "Preguntas",
    category: "Categoría",
    all: "De todo",
    categories: {
      cine: "Cine y series",
      ciencia: "Ciencia",
      geografia: "Geografía",
      deportes: "Deportes",
      musica: "Música",
      naturaleza: "Naturaleza",
      historia: "Historia",
      latam: "Argentina y Latinoamérica",
    } satisfies Record<Category, string>,
    question: (n: number, total: number) => `Pregunta ${n} de ${total}`,
    double: "Última: vale doble",
    ready: "Leé la pregunta…",
    answered: (n: number, total: number) => `${n} de ${total} ya contestaron`,
    seconds: (n: number) => `${n} segundos`,
    correct: "Respuesta correcta",
    board: "Posiciones",
    next: "Siguiente",
    results: "Ver resultados",
    points: (n: string) => `${n} pts`,
    streak: (n: number) => `Racha ×${n}`,
    up: (n: number) => `Subió ${n}`,
    down: (n: number) => `Bajó ${n}`,
    final: "Resultado final",
    winner: (name: string) => `¡${name} es el Sabelotodo!`,
    again: "Jugar de nuevo",
    exit: "Salir a Aura",
  },
  en: {
    title: "Know-it-all",
    pitch:
      "The living-room quiz: the question is on the TV and everyone answers on their phone. Faster means more points.",
    count: "Questions",
    category: "Category",
    all: "A bit of everything",
    categories: {
      cine: "Film and TV",
      ciencia: "Science",
      geografia: "Geography",
      deportes: "Sports",
      musica: "Music",
      naturaleza: "Nature",
      historia: "History",
      latam: "Argentina and Latin America",
    } satisfies Record<Category, string>,
    question: (n: number, total: number) => `Question ${n} of ${total}`,
    double: "Last one: double points",
    ready: "Read the question…",
    answered: (n: number, total: number) => `${n} of ${total} have answered`,
    seconds: (n: number) => `${n} seconds`,
    correct: "Correct answer",
    board: "Standings",
    next: "Next",
    results: "See results",
    points: (n: string) => `${n} pts`,
    streak: (n: number) => `Streak ×${n}`,
    up: (n: number) => `Up ${n}`,
    down: (n: number) => `Down ${n}`,
    final: "Final result",
    winner: (name: string) => `${name} is the Know-it-all!`,
    again: "Play again",
    exit: "Back to Aura",
  },
});
