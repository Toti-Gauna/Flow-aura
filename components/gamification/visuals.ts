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
import { relativeFormat } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";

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

/** Rareza de un logro (en masculino: "logro raro"). */
export const RARITY_STYLE: Record<
  Rarity,
  { label: Readonly<Record<Locale, string>>; color: string }
> = {
  COMMON: { label: { es: "común", en: "common" }, color: "#9aa3b2" },
  RARE: { label: { es: "raro", en: "rare" }, color: "#00ddb3" },
  EPIC: { label: { es: "épico", en: "epic" }, color: "#a78bfa" },
  LEGENDARY: { label: { es: "legendario", en: "legendary" }, color: "#ffd76a" },
};

/** "en 5 horas", "mañana" / "in 5 hours", "tomorrow": cuándo se renuevan las misiones. */
export function renewsIn(ms: number, locale: Locale): string {
  const hours = Math.max(1, Math.round(ms / 3_600_000));
  const format = relativeFormat(locale);
  if (hours < 24) return format.format(hours, "hour");
  return format.format(Math.round(hours / 24), "day");
}
