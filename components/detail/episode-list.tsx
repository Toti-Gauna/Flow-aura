"use client";

import { Play } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useState, type ReactNode } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { CARD_SIZES } from "@/components/media/card-sizes";
import { Rail } from "@/components/media/rail";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, FocusableLink, useTvFocusable } from "@/components/tv";
import { ProgressBar } from "@/components/ui";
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

/**
 * Temporadas y episodios: selector de temporada con indicador animado y un rail con cada
 * episodio (imagen, duración, sinopsis y progreso); cada uno abre el player. Arranca en la
 * temporada que se está viendo.
 */
const copy = defineCopy({
  es: {
    seasons: "Temporadas",
    episodes: "Episodios",
    watch: (number: number) => `Ver episodio ${number}`,
    episode: (number: number) => `Episodio ${number}`,
    watched: "visto",
    season: "T",
    progress: (name: string) => `Progreso de ${name}`,
  },
  en: {
    seasons: "Seasons",
    episodes: "Episodes",
    watch: (number: number) => `Watch episode ${number}`,
    episode: (number: number) => `Episode ${number}`,
    watched: "watched",
    season: "S",
    progress: (name: string) => `${name} progress`,
  },
});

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
  const watching = local ? recordEntry(local) : demo;
  const [selected, setSelected] = useState(
    () => watching?.episode?.season ?? seasons[0]?.number ?? 1,
  );
  const season = seasons.find((item) => item.number === selected) ?? seasons[0];
  if (!season) return null;

  const selector =
    seasons.length > 1 ? (
      <div
        role="group"
        aria-label={t.seasons}
        className="glass-subtle flex flex-wrap gap-1 rounded-full p-1"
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
                "relative min-h-9 rounded-full px-4 text-body font-medium outline-offset-2 transition-colors",
                active ? "text-bg" : "text-text-secondary hover:text-text-primary",
                "data-[focused=true]:outline-2 data-[focused=true]:outline-aura-1",
              )}
            >
              {active && (
                <motion.span
                  layoutId="season-indicator"
                  transition={reduce ? { duration: 0 } : spring.snappy}
                  className="absolute inset-0 -z-10 rounded-full bg-aura shadow-glow-sm inset-shadow-[0_1px_0_rgb(255_255_255/0.45)]"
                />
              )}
              <span className="relative">{item.name}</span>
            </FocusableButton>
          );
        })}
      </div>
    ) : null;

  return (
    <div className="isolate">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={season.number}
          initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 }}
          transition={{ duration: reduce ? 0.12 : 0.22 }}
        >
          <Rail
            id="episodes"
            title={seasons.length > 1 ? t.episodes : `${t.episodes} · ${season.name}`}
            items={season.episodes}
            getKey={(episode) => episode.id}
            estimateWidth={332}
            action={selector}
            renderItem={(episode) => (
              <EpisodeCard
                href={watchHref(slug, { season: season.number, number: episode.number })}
                episode={episode}
                season={season.number}
                progress={episodeProgress(watching, season.number, episode.number)}
                remaining={
                  watching?.episode?.season === season.number &&
                  watching.episode.number === episode.number
                    ? formatRemaining(remainingMinutes(watching), locale)
                    : null
                }
                backdrop={backdrop}
                palette={palette}
              />
            )}
          />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function EpisodeCard({
  href,
  episode,
  season,
  progress,
  remaining,
  backdrop,
  palette,
}: {
  href: string;
  episode: Episode;
  season: number;
  progress: number;
  remaining: string | null;
  backdrop: string;
  palette: AuraPalette;
}) {
  const playable = episode.streamUrl !== null;
  const t = useCopy(copy);
  const code = season > 0 ? `${t.season}${season} · E${episode.number}` : `E${episode.number}`;
  const duration = `${episode.durationMinutes} min`;
  // Después del "Ver episodio N", el texto visible de la tarjeta en el mismo orden (WCAG 2.5.3).
  const label = `${playable ? t.watch(episode.number) : t.episode(episode.number)}: ${[
    code,
    duration,
    episode.name,
    remaining,
    episode.synopsis,
    progress >= 1 ? t.watched : null,
  ]
    .filter(Boolean)
    .join(". ")}`;
  const focusKey = `episodes:${episode.id}`;
  const content = (
    <>
      <div className="card-edge relative aspect-video overflow-hidden rounded-lg bg-surface-2 shadow-depth-sm ring-aura-1 transition-shadow group-hover/episode:shadow-glow-sm group-focus-visible/episode:shadow-glow-md group-focus-visible/episode:ring-2 group-data-[focused=true]/episode:shadow-glow-md group-data-[focused=true]/episode:ring-2">
        <Image
          src={episode.still ?? backdrop}
          alt=""
          fill
          sizes={CARD_SIZES.landscape}
          placeholder={auraPlaceholder(palette)}
          className={cn("object-cover", !episode.still && "opacity-60")}
        />
        <div className="absolute inset-0 bg-linear-to-t from-bg/80 via-transparent to-transparent" />
        {playable && (
          <span
            aria-hidden
            className="absolute top-1/2 left-1/2 grid size-12 [transform:translate(-50%,-50%)] place-items-center rounded-full bg-bg/60 text-text-primary opacity-0 inset-ring inset-ring-white/30 transition-opacity duration-(--duration-fast) group-hover/episode:opacity-100 group-focus-visible/episode:opacity-100 group-data-[focused=true]/episode:opacity-100"
          >
            <Play className="size-5 fill-current" />
          </span>
        )}
        <span className="absolute bottom-3 left-3 font-display text-lead font-semibold text-text-primary">
          {code}{" "}
        </span>
        <span className="absolute right-3 bottom-3 rounded-full bg-bg/70 px-2 py-0.5 text-caption text-text-primary inset-ring inset-ring-white/14">
          {duration}{" "}
        </span>
        {progress > 0 && (
          <ProgressBar
            value={progress * 100}
            size="thin"
            label={t.progress(episode.name)}
            className="absolute inset-x-0 bottom-0"
          />
        )}
      </div>
      <h3 className="text-body font-semibold text-text-primary">{episode.name} </h3>
      {remaining && <p className="text-caption text-aura-1">{remaining} </p>}
      {episode.synopsis && (
        <p className="line-clamp-2 text-caption text-text-secondary">{episode.synopsis}</p>
      )}
    </>
  );
  const className =
    "group/episode flex w-72 flex-col gap-2 rounded-lg outline-none tv:w-[23rem] desktop:w-80";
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
