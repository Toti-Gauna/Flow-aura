import { Play, Sparkles, Users } from "lucide-react";

import { FocusableLink } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { GAME_KINDS, gamesOfKind, type GameEntry } from "@/lib/games/registry";
import type { Locale } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils/cn";

import { hubCopy } from "./copy";
import { GAME_ART_CSS, GameArt } from "./game-art";
import { artBadge, HubGameCard } from "./game-card";
import { KIND_ICONS } from "./icons";

/**
 * Hub de juegos (`/aura`): el juego destacado arriba y una grilla por familia, en el orden de
 * `GAME_KINDS`. Lee todo de `lib/games/registry.ts`: sumar un juego es sumar una entrada.
 * En el celular cada familia es una fila que se desliza; en desktop y TV, una grilla que se
 * recorre con Tab o con las flechas del control.
 */
export function GamesHub({
  locale,
  featured,
  arts = {},
}: {
  locale: Locale;
  featured: GameEntry;
  /** slug → textura (solo los juegos que tienen una; ver `gameArts`). */
  arts?: Readonly<Record<string, string>>;
}) {
  const t = hubCopy[locale];
  const families = GAME_KINDS.map((kind) => ({ kind, games: gamesOfKind(kind) })).filter(
    (family) => family.games.length > 0,
  );
  return (
    <div className="flex flex-col gap-10 px-(--page-inset) pt-6 pb-10 tv:gap-12 tv:px-0 tv:pt-0 desktop:gap-12 desktop:pt-8">
      <style>{GAME_ART_CSS}</style>
      <div data-focus-row className="flex flex-col gap-6 tv:gap-8">
        <header className="flex flex-col gap-2">
          <p className="flex items-center gap-2 eyebrow text-aura-1">
            <Sparkles aria-hidden className="size-4" />
            {t.eyebrow}
          </p>
          <h1 className="font-display text-headline font-semibold">{t.title}</h1>
          <p className="max-w-2xl text-body text-text-secondary">{t.lead}</p>
        </header>

        <FeaturedGame game={featured} art={arts[featured.slug]} locale={locale} />
      </div>

      {/* Atajos a cada familia (en TV se llega bajando con el control). */}
      <nav aria-label={t.families} className="-mt-4 tv:hidden">
        <ul className="-mx-(--page-inset) flex [scrollbar-width:none] gap-2 overflow-x-auto px-(--page-inset) py-1">
          {families.map(({ kind, games }) => {
            const Icon = KIND_ICONS[kind];
            return (
              <li key={kind} className="shrink-0">
                <a
                  href={`#juegos-${kind}`}
                  className="glass-flat flex h-11 items-center gap-2 rounded-full pr-4 pl-3 text-caption font-medium text-text-primary transition-colors duration-(--duration-fast) hover:bg-white/10"
                >
                  <span className="grid size-7 place-items-center rounded-full bg-white/10">
                    <Icon aria-hidden className="size-4 text-aura-1" />
                  </span>
                  {t.kinds[kind].badge}
                  <span className="text-text-secondary tabular-nums">{games.length}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {families.map(({ kind, games }) => {
        const Icon = KIND_ICONS[kind];
        return (
          <section
            key={kind}
            id={`juegos-${kind}`}
            aria-labelledby={`juegos-${kind}-titulo`}
            data-focus-row
            className="flex scroll-mt-24 flex-col gap-4"
          >
            <header className="flex items-end justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="grid size-11 shrink-0 place-items-center rounded-md bg-white/8 inset-ring inset-ring-white/12"
                >
                  <Icon className="size-5 text-aura-1" />
                </span>
                <div className="flex flex-col">
                  <h2 id={`juegos-${kind}-titulo`} className="section-title">
                    {t.kinds[kind].heading}
                  </h2>
                  <p className="text-caption text-text-secondary">{t.kinds[kind].text}</p>
                </div>
              </div>
              <p className="shrink-0 text-caption text-text-secondary tabular-nums max-sm:hidden">
                {t.count(games.length)}
              </p>
            </header>
            <ul
              className={cn(
                "grid grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))] gap-4 tv:grid-cols-4 tv:gap-5",
                // Celular: fila que se desliza de borde a borde, con imán.
                "mobile:-mx-(--page-inset) mobile:flex mobile:snap-x mobile:snap-mandatory mobile:scroll-px-(--page-inset) mobile:[scrollbar-width:none] mobile:gap-3 mobile:overflow-x-auto mobile:px-(--page-inset) mobile:py-2",
              )}
            >
              {games.map((game, index) => (
                <li
                  key={game.slug}
                  className="mobile:w-[68vw] mobile:max-w-72 mobile:shrink-0 mobile:snap-start"
                >
                  <HubGameCard game={game} art={arts[game.slug]} index={index} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** El juego destacado: un panel ancho con su arte, a lo consola. */
function FeaturedGame({ game, art, locale }: { game: GameEntry; art?: string; locale: Locale }) {
  const t = hubCopy[locale];
  const KindIcon = KIND_ICONS[game.kind];
  return (
    <section
      aria-labelledby="juego-destacado"
      className="relative isolate flex min-h-[21rem] flex-col justify-end overflow-hidden rounded-xl bg-surface-2 p-5 ring-1 ring-white/12 sm:min-h-[24rem] sm:p-8 tv:min-h-[19rem] tv:p-8"
    >
      <GameArt colors={game.colors} icon={game.icon} art={art} size="hero" className="-z-10" />
      <span
        aria-hidden
        className="absolute inset-0 -z-10 bg-linear-to-t from-black/85 via-black/35 to-transparent sm:bg-linear-to-r sm:from-black/80 sm:via-black/45 sm:to-transparent"
      />
      <div className="flex max-w-xl flex-col items-start gap-4">
        <span className="inline-flex h-7 items-center rounded-full bg-white px-3 text-[0.6875rem] font-bold tracking-[0.14em] text-black uppercase">
          {t.featured}
        </span>
        <div className="flex flex-col gap-2">
          <h2
            id="juego-destacado"
            className="font-display text-display leading-none font-semibold text-white"
          >
            {game.name[locale]}
          </h2>
          <p className="text-lead text-white/85">{game.pitch[locale]}</p>
        </div>
        <ul className="flex flex-wrap gap-2">
          <li className={artBadge}>
            <KindIcon aria-hidden className="size-3.5" />
            {t.kinds[game.kind].heading}
          </li>
          <li className={artBadge}>
            <Users aria-hidden className="size-3.5" />
            {t.players(game.players)}
          </li>
        </ul>
        <FocusableLink
          href={game.href}
          focusKey="game:featured"
          initialFocus
          aria-label={t.playLabel(game.name[locale])}
          className={cn(
            buttonVariants({ variant: "primary", size: "lg" }),
            "gap-2 data-[focused=true]:scale-[1.06] data-[focused=true]:ring-3 data-[focused=true]:ring-white",
          )}
        >
          <Play aria-hidden className="fill-current" />
          {t.play}
        </FocusableLink>
      </div>
    </section>
  );
}
