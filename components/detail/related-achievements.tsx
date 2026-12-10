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

/** Logros que suma mirar este título (el progreso real llega con la gamificación). */
export function RelatedAchievements({
  achievements,
  locale,
}: {
  achievements: readonly AchievementDef[];
  locale: Locale;
}) {
  if (achievements.length === 0) return null;
  return (
    <section aria-labelledby="related-achievements" className="flex flex-col gap-4">
      <h2 id="related-achievements" className="font-display text-title text-text-primary">
        {locale === "en" ? "Achievements it counts toward" : "Logros que suma"}
      </h2>
      <ul className="grid gap-3 desktop:grid-cols-2">
        {achievements.map((achievement) => {
          const Icon = ICONS[achievement.metric] ?? Trophy;
          const rarity = RARITY[achievement.rarity];
          return (
            <li
              key={achievement.key}
              className="flex items-center gap-4 rounded-xl border border-white/10 bg-surface-1/70 p-4"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,color-mix(in_oklab,var(--aura-1)_60%,#000),color-mix(in_oklab,var(--aura-2)_50%,#000))]">
                <Icon aria-hidden className="size-6 text-text-primary" />
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-body font-semibold text-text-primary">{achievement.name}</p>
                <p className="text-caption text-text-secondary">{achievement.description}</p>
                <p className="text-caption">
                  <span className={cn("font-medium", rarity.className)}>
                    {rarity.label[locale]}
                  </span>
                  <span className="text-text-secondary"> · +{achievement.xp} XP</span>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
