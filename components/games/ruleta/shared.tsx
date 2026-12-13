import {
  Atom,
  Clapperboard,
  Compass,
  Landmark,
  Music,
  Sparkles,
  Trophy,
  type LucideIcon,
} from "lucide-react";

import { defineCopy } from "@/lib/i18n/copy";

/**
 * Lo que comparten la tele y el celular de Ruleta del Saber. Las casillas siguen el orden de
 * `RULETA_CATEGORIES` (cine, ciencia, geografía, deportes, música, historia) más el Comodín.
 */
export const SLICE_COLORS = [
  "#a78bfa",
  "#22d3ee",
  "#a3e635",
  "#fb7185",
  "#fbbf24",
  "#2dd4bf",
  "#f5f5fa",
] as const;

export const SLICE_ICONS: readonly LucideIcon[] = [
  Clapperboard,
  Atom,
  Compass,
  Trophy,
  Music,
  Landmark,
  Sparkles,
];

export const copy = defineCopy({
  es: {
    title: "Ruleta del Saber",
    pitch:
      "Girá la ruleta desde el celular, respondé la pregunta y juntá las insignias. Si acertás, seguís girando.",
    goal: "Insignias para ganar",
    goals: { 3: "Corta · 3 insignias", 6: "Completa · 6 insignias" },
    slices: ["Cine y series", "Ciencia", "Geografía", "Deportes", "Música", "Historia", "Comodín"],
    wheel: "Ruleta",
    players: "Jugadores",
    turnOf: (name: string) => `Turno de ${name}`,
    spinPrompt: "Girá la ruleta desde el celular",
    spinning: "Girando…",
    pickPrompt: "Elige categoría para jugar por la insignia",
    forBadge: "Por la insignia",
    streak: (n: number) => `${n} de 3 aciertos seguidos`,
    badges: (n: number, goal: number) => `${n} de ${goal} insignias`,
    badge: (name: string, has: boolean) => `${name}: ${has ? "ganada" : "falta"}`,
    right: "¡Correcto!",
    wrong: "No era esa",
    timeout: "Se acabó el tiempo",
    final: "Fin de la partida",
    winner: (name: string) => `¡${name} juntó las insignias!`,
    again: "Jugar de nuevo",
    exit: "Salir a Aura",
  },
  en: {
    title: "Wheel of Wits",
    pitch:
      "Spin the wheel from your phone, answer the question and collect the badges. Get it right and you spin again.",
    goal: "Badges to win",
    goals: { 3: "Short · 3 badges", 6: "Full · 6 badges" },
    slices: ["Film and TV", "Science", "Geography", "Sports", "Music", "History", "Wildcard"],
    wheel: "Wheel",
    players: "Players",
    turnOf: (name: string) => `${name}'s turn`,
    spinPrompt: "Spin the wheel from your phone",
    spinning: "Spinning…",
    pickPrompt: "Picks a category to play for the badge",
    forBadge: "For the badge",
    streak: (n: number) => `${n} of 3 in a row`,
    badges: (n: number, goal: number) => `${n} of ${goal} badges`,
    badge: (name: string, has: boolean) => `${name}: ${has ? "earned" : "missing"}`,
    right: "Correct!",
    wrong: "Not that one",
    timeout: "Time's up",
    final: "Game over",
    winner: (name: string) => `${name} collected the badges!`,
    again: "Play again",
    exit: "Back to Aura",
  },
});

/** Las insignias de un jugador: seis medallones, encendidos los que ya ganó. */
export function Badges({
  earned,
  labels,
  size = "size-8",
  describe,
}: {
  earned: readonly number[];
  labels: readonly string[];
  size?: string;
  describe(name: string, has: boolean): string;
}) {
  return (
    <ul className="flex gap-1.5">
      {SLICE_ICONS.slice(0, 6).map((Icon, index) => {
        const has = earned.includes(index);
        return (
          <li
            key={index}
            role="img"
            aria-label={describe(labels[index] ?? "", has)}
            data-earned={has || undefined}
            className={`grid ${size} place-items-center rounded-full transition-[background-color,color,transform] duration-(--duration-base) ease-(--ease-spring) ${
              has
                ? "scale-100 text-bg"
                : "scale-90 bg-white/8 text-white/30 inset-ring inset-ring-white/10"
            }`}
            style={has ? { backgroundColor: SLICE_COLORS[index] } : undefined}
          >
            <Icon aria-hidden className="size-[58%]" />
          </li>
        );
      })}
    </ul>
  );
}
