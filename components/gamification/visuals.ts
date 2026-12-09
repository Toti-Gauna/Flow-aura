import {
  Bookmark,
  Brush,
  Clapperboard,
  Compass,
  Flame,
  Layers,
  Moon,
  Radio,
  Sparkles,
  ThumbsUp,
  Tv,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { Rarity } from "@/lib/gamification/catalog";

/** Íconos de los logros (el catálogo guarda el nombre de Lucide). */
export const ACHIEVEMENT_ICONS: Readonly<Record<string, LucideIcon>> = {
  Bookmark,
  Brush,
  Clapperboard,
  Compass,
  Flame,
  Layers,
  Moon,
  Radio,
  Sparkles,
  ThumbsUp,
  Tv,
  Users,
};

export function achievementIcon(name: string): LucideIcon {
  return ACHIEVEMENT_ICONS[name] ?? Sparkles;
}

export const RARITY_STYLE: Record<Rarity, { label: string; color: string }> = {
  COMMON: { label: "Común", color: "#9aa3b2" },
  RARE: { label: "Raro", color: "#00ddb3" },
  EPIC: { label: "Épico", color: "#a78bfa" },
  LEGENDARY: { label: "Legendario", color: "#ffd76a" },
};

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** "en 5 h", "en 2 días": cuándo se renuevan las misiones. */
export function renewsIn(ms: number): string {
  const hours = Math.max(1, Math.round(ms / 3_600_000));
  if (hours < 24) return `en ${hours} ${plural(hours, "hora", "horas")}`;
  const days = Math.round(hours / 24);
  return `en ${days} ${plural(days, "día", "días")}`;
}
