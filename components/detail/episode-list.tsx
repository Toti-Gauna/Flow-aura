"use client";

import { ChevronDown, Play } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useId, useState, type ReactNode } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, FocusableLink, useTvFocusable } from "@/components/tv";
import { buttonVariants, ProgressBar } from "@/components/ui";
import { auraPlaceholder, type AuraPalette } from "@/lib/aura";
import type { Episode, Season } from "@/lib/content/types";
import { defineCopy } from "@/lib/i18n/copy";
import {
  episodeProgress,
  formatRemaining,
  remainingMinutes,
  type ContinueWatching,
} from "@/lib/library/types";
import { spring } from "@/lib/motion/tokens";
import { watchHref } from "@/lib/player/playback";
import { recordEntry, useProgress } from "@/lib/player/progress";
import { cn } from "@/lib/utils/cn";

export interface EpisodeListProps {
  slug: string;
  seasons: readonly Season[];
  /**
   * Lo que el perfil demo está viendo de esta serie (progreso de cada episodio). Lo visto
   * en el dispositivo tiene prioridad.
   */
  watching: Pick<ContinueWatching, "episode" | "durationMinutes" | "positionMinutes"> | null;
  /** Arte de reemplazo para episodios sin imagen. */
  backdrop: string;
  palette: AuraPalette;
}

/** Cuántos episodios se muestran antes de "Ver todos" (las temporadas largas no alargan la ficha). */
const VISIBLE_EPISODES = 10;
/** La miniatura mide 8 u 11 rem según el dispositivo. */
const STILL_SIZES = "(min-width: 1024px) 264px, 160px";

const copy = defineCopy({
  es: {
    seasons: "Temporadas",
    episodes: "Episodios",
    watch: (number: number) => `Ver episodio ${number}`,
    episode: (number: number) => `Episodio ${number}`,
    watched: "visto",
    showAll: (count: number) => `Ver los ${count} episodios`,
    progress: (name: string) => `Progreso de ${name}`,
  },
  en: {
    seasons: "Seasons",
    episodes: "Episodes",
    watch: (number: number) => `Watch episode ${number}`,
    episode: (number: number) => `Episode ${number}`,
    watched: "watched",
    showAll: (count: number) => `Show all ${count} episodes`,
    progress: (name: string) => `${name} progress`,
  },
});

/**
 * Temporadas y episodios: pestañas de temporada (texto con un subrayado que se desliza) y
 * una lista simple, un episodio por fila (miniatura, número, nombre, duración, sinopsis y
 * progreso); cada uno abre el player. Arranca en la temporada que se está viendo.
 */
export function EpisodeList({
  slug,
  seasons,
  watching: demo,
  backdrop,
  palette,
}: EpisodeListProps) {
  const reduce = usePrefersReducedMotion();
  const local = useProgress(slug);
  const t = useCopy(copy);
  const locale = useLocale();
  const headingId = useId();
  const watching = local ? recordEntry(local) : demo;
  const [selected, setSelected] = useState(
    () => watching?.episode?.season ?? seasons[0]?.number ?? 1,
  );
  const [expanded, setExpanded] = useState<number | null>(null);
  const season = seasons.find((item) => item.number === selected) ?? seasons[0];
  if (!season) return null;

  const showAll = expanded === season.number || season.episodes.length <= VISIBLE_EPISODES;
  const episodes = showAll ? season.episodes : season.episodes.slice(0, VISIBLE_EPISODES);

  return (
    <section
      aria-labelledby={headingId}
      className="isolate flex flex-col gap-4 px-(--rail-inset) tv:gap-6"
    >
      <div data-focus-row className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
        <h2 id={headingId} className="section-title text-text-primary">
          {t.episodes}
        </h2>
        {seasons.length > 1 ? (
          <div
            role="group"
            aria-label={t.seasons}
            className="-mx-2 flex max-w-full [scrollbar-width:none] gap-1 overflow-x-auto px-2 py-2 [&::-webkit-scrollbar]:hidden"
          >
            {seasons.map((item) => {
              const active = item.number === season.number;
              return (
                <FocusableButton
                  key={item.number}
                  focusKey={`seasons:${item.number}`}
                  aria-pressed={active}
                  onClick={() => setSelected(item.number)}
                  className={cn(
                    "relative min-h-10 shrink-0 rounded-full px-3 text-body font-medium whitespace-nowrap transition-colors duration-(--duration-fast)",
                    active ? "text-text-primary" : "text-text-secondary hover:text-text-primary",
                  )}
                >
                  {item.name}
                  {active && (
                    <motion.span
                      layoutId={`${headingId}-season`}
                      transition={reduce ? { duration: 0 } : spring.snappy}
                      className="absolute inset-x-3 bottom-0.5 h-0.5 rounded-full bg-aura"
                    />
                  )}
                </FocusableButton>
              );
            })}
          </div>
        ) : (
          <p className="text-body text-text-secondary">{season.name}</p>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={season.number}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.12 : 0.2 }}
          className="flex max-w-5xl flex-col gap-4"
        >
          <ol className="flex flex-col divide-y divide-white/8">
            {episodes.map((episode) => {
              const current =
                watching?.episode?.season === season.number &&
                watching.episode.number === episode.number;
              return (
                <li key={episode.id}>
                  <EpisodeRow
                    href={watchHref(slug, { season: season.number, number: episode.number })}
                    episode={episode}
                    progress={episodeProgress(watching, season.number, episode.number)}
                    remaining={
                      current && watching
                        ? formatRemaining(remainingMinutes(watching), locale)
                        : null
                    }
                    backdrop={backdrop}
                    palette={palette}
                  />
                </li>
              );
            })}
          </ol>
          {!showAll && (
            <FocusableButton
              focusKey={`episodes:all:${season.number}`}
              onClick={() => setExpanded(season.number)}
              className={cn(buttonVariants({ variant: "secondary" }), "self-start")}
            >
              <ChevronDown aria-hidden />
              {t.showAll(season.episodes.length)}
            </FocusableButton>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

function EpisodeRow({
  href,
  episode,
  progress,
  remaining,
  backdrop,
  palette,
}: {
  href: string;
  episode: Episode;
  progress: number;
  remaining: string | null;
  backdrop: string;
  palette: AuraPalette;
}) {
  const playable = episode.streamUrl !== null;
  const t = useCopy(copy);
  const duration = `${episode.durationMinutes} min`;
  // Después del "Ver episodio N", el texto visible de la fila en el mismo orden (WCAG 2.5.3).
  const label = `${playable ? t.watch(episode.number) : t.episode(episode.number)}: ${[
    episode.name,
    duration,
    remaining,
    episode.synopsis,
    progress >= 1 ? t.watched : null,
  ]
    .filter(Boolean)
    .join(". ")}`;
  const focusKey = `episodes:${episode.id}`;
  const content = (
    <>
      <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-md bg-surface-2 tv:w-44 desktop:w-44">
        <Image
          src={episode.still ?? backdrop}
          alt=""
          fill
          sizes={STILL_SIZES}
          placeholder={auraPlaceholder(palette)}
          className={cn("object-cover", !episode.still && "opacity-60")}
        />
        {playable && (
          <span
            aria-hidden
            className="absolute inset-0 grid place-items-center bg-bg/40 text-text-primary opacity-0 transition-opacity duration-(--duration-fast) group-hover/episode:opacity-100 group-focus-visible/episode:opacity-100 group-data-[focused=true]/episode:opacity-100"
          >
            <Play className="size-6 fill-current" />
          </span>
        )}
        {progress > 0 && (
          <ProgressBar
            value={progress * 100}
            size="thin"
            label={t.progress(episode.name)}
            className="absolute inset-x-0 bottom-0 rounded-none"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline gap-4">
          <h3 className="min-w-0 flex-1 text-body font-semibold text-text-primary">
            <span className="text-text-secondary tabular-nums">{episode.number}. </span>
            {episode.name}{" "}
          </h3>
          <span className="shrink-0 text-caption text-text-secondary tabular-nums">
            {duration}{" "}
          </span>
        </div>
        {remaining && <p className="text-caption text-aura-1">{remaining} </p>}
        {episode.synopsis && (
          <p className="line-clamp-2 max-w-3xl text-caption text-text-secondary desktop:text-body">
            {episode.synopsis}
          </p>
        )}
      </div>
    </>
  );
  const className = cn(
    "group/episode -mx-3 flex items-center gap-4 rounded-lg px-3 py-4 transition-colors duration-(--duration-fast) hover:bg-white/5 data-[focused=true]:bg-white/8 tv:gap-6 desktop:gap-6",
    remaining && "bg-white/5",
  );
  if (!playable) {
    return (
      <StillEpisode focusKey={focusKey} label={label} className={className}>
        {content}
      </StillEpisode>
    );
  }
  return (
    <FocusableLink href={href} focusKey={focusKey} aria-label={label} className={className}>
      {content}
    </FocusableLink>
  );
}

/** Episodio sin stream: se lee (y en TV recibe foco para recorrer la temporada). */
function StillEpisode({
  focusKey,
  label,
  className,
  children,
}: {
  focusKey: string;
  label: string;
  className: string;
  children: ReactNode;
}) {
  const { ref } = useTvFocusable<HTMLElement>({ focusKey });
  return (
    <article ref={ref} tabIndex={-1} aria-label={label} className={className}>
      {children}
    </article>
  );
}
