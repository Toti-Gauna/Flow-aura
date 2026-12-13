import { CastList } from "@/components/detail/cast-list";
import { RelatedAchievements } from "@/components/detail/related-achievements";
import { TechSheet } from "@/components/detail/tech-sheet";
import type { Title } from "@/lib/content/types";
import type { AchievementDef } from "@/lib/gamification/catalog";
import type { Locale } from "@/lib/i18n/locales";

/**
 * "Acerca de": el cierre de la ficha. Junta en un bloque de solo texto la bajada, el elenco,
 * los logros y la ficha técnica, para que arriba quede lo esencial.
 */
export function About({
  title,
  achievements,
  locale,
}: {
  title: Title;
  achievements: readonly AchievementDef[];
  locale: Locale;
}) {
  const en = locale === "en";
  return (
    <section
      aria-labelledby="about"
      className="mx-(--rail-inset) flex flex-col gap-8 border-t border-white/8 pt-10"
    >
      <div className="flex flex-col gap-2">
        <h2 id="about" className="section-title text-text-primary">
          {en ? `About ${title.name}` : `Acerca de ${title.name}`}
        </h2>
        {title.tagline && <p className="text-lead text-text-secondary">{title.tagline}</p>}
      </div>
      <div className="grid gap-10 tv:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] tv:gap-16 desktop:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] desktop:gap-16">
        <div className="flex flex-col gap-10">
          {title.cast.length > 0 && (
            <section aria-labelledby="cast" className="flex flex-col gap-3">
              <h3 id="cast" className="eyebrow text-text-secondary">
                {en ? "Cast" : "Elenco"}
              </h3>
              <CastList cast={title.cast} />
            </section>
          )}
          <RelatedAchievements achievements={achievements} locale={locale} heading="h3" />
        </div>
        <TechSheet title={title} locale={locale} />
      </div>
    </section>
  );
}
