import { Compass, Film, Trophy, Tv, type LucideIcon } from "lucide-react";

import type { AchievementDef, Rarity } from "@/lib/gamification/catalog";
import type { Locale } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils/cn";

const ICONS: Record<string, LucideIcon> = {
  episodes_watched: Tv,
  movies_watched: Film,
  genres_explored: Compass,
};

const RARITY: Record<Rarity, { label: Record<Locale, string>; className: string }> = {
  COMMON: { label: { es: "Común", en: "Common" }, className: "text-text-secondary" },
  RARE: { label: { es: "Rara", en: "Rare" }, className: "text-brand-cyan" },
  EPIC: { label: { es: "Épica", en: "Epic" }, className: "text-brand-magenta" },
  LEGENDARY: { label: { es: "Legendaria", en: "Legendary" }, className: "text-warning" },
};

/**
 * Logros que suma mirar este título (el progreso real llega con la gamificación): una lista
 * compacta, sin tarjetas. `heading` baja el encabezado a `h3` dentro de otro bloque.
 */
export function RelatedAchievements({
  achievements,
  locale,
  heading: Heading = "h2",
}: {
  achievements: readonly AchievementDef[];
  locale: Locale;
  heading?: "h2" | "h3";
}) {
  if (achievements.length === 0) return null;
  return (
    <section aria-labelledby="related-achievements" className="flex flex-col gap-3">
      <Heading
        id="related-achievements"
        className={
          Heading === "h2" ? "section-title text-text-primary" : "eyebrow text-text-secondary"
        }
      >
        {locale === "en" ? "Achievements it counts toward" : "Logros que suma"}
      </Heading>
      <ul className="flex flex-col gap-3">
        {achievements.map((achievement) => {
          const Icon = ICONS[achievement.metric] ?? Trophy;
          const rarity = RARITY[achievement.rarity];
          return (
            <li key={achievement.key} className="flex items-start gap-3">
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-aura-1" />
              <div className="flex min-w-0 flex-col">
                <p className="text-body text-text-primary">
                  {achievement.name}
                  <span className="text-caption text-text-secondary">
                    {" · "}
                    <span className={cn("font-medium", rarity.className)}>
                      {rarity.label[locale]}
                    </span>
                    {" · "}+{achievement.xp} XP
                  </span>
                </p>
                <p className="text-caption text-text-secondary">{achievement.description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
