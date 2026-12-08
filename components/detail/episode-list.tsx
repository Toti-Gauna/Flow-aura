"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useState } from "react";

import { CARD_SIZES } from "@/components/media/card-sizes";
import { Rail } from "@/components/media/rail";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, useTvFocusable } from "@/components/tv";
import { ProgressBar } from "@/components/ui";
import { auraPlaceholder, type AuraPalette } from "@/lib/aura";
import type { Episode, Season } from "@/lib/content/types";
import {
  episodeProgress,
  formatRemaining,
  remainingMinutes,
  type ContinueWatching,
} from "@/lib/library/types";
import { spring } from "@/lib/motion/tokens";
import { cn } from "@/lib/utils/cn";

export interface EpisodeListProps {
  seasons: readonly Season[];
  /** Lo que el perfil está viendo de esta serie (progreso de cada episodio). */
  watching: Pick<ContinueWatching, "episode" | "durationMinutes" | "positionMinutes"> | null;
  /** Arte de reemplazo para episodios sin imagen. */
  backdrop: string;
  palette: AuraPalette;
}

/**
 * Temporadas y episodios: selector de temporada con indicador animado y un rail con cada
 * episodio (imagen, duración, sinopsis y progreso). Arranca en la temporada que se está
 * viendo.
 */
export function EpisodeList({ seasons, watching, backdrop, palette }: EpisodeListProps) {
  const reduce = usePrefersReducedMotion();
  const [selected, setSelected] = useState(
    () => watching?.episode?.season ?? seasons[0]?.number ?? 1,
  );
  const season = seasons.find((item) => item.number === selected) ?? seasons[0];
  if (!season) return null;

  const selector =
    seasons.length > 1 ? (
      <div role="group" aria-label="Temporadas" className="flex flex-wrap gap-1">
        {seasons.map((item) => {
          const active = item.number === season.number;
          return (
            <FocusableButton
              key={item.number}
              focusKey={`seasons:${item.number}`}
              aria-pressed={active}
              onClick={() => setSelected(item.number)}
              className={cn(
                "relative rounded-full px-4 py-1.5 text-body font-medium outline-offset-2 transition-colors",
                active ? "text-bg" : "text-text-secondary hover:text-text-primary",
                "data-[focused=true]:outline-2 data-[focused=true]:outline-aura-1",
              )}
            >
              {active && (
                <motion.span
                  layoutId="season-indicator"
                  transition={reduce ? { duration: 0 } : spring.snappy}
                  className="absolute inset-0 -z-10 rounded-full bg-text-primary"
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
            title={seasons.length > 1 ? "Episodios" : `Episodios · ${season.name}`}
            items={season.episodes}
            getKey={(episode) => episode.id}
            estimateWidth={332}
            action={selector}
            renderItem={(episode) => (
              <EpisodeCard
                episode={episode}
                season={season.number}
                progress={episodeProgress(watching, season.number, episode.number)}
                remaining={
                  watching?.episode?.season === season.number &&
                  watching.episode.number === episode.number
                    ? formatRemaining(remainingMinutes(watching))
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
  episode,
  season,
  progress,
  remaining,
  backdrop,
  palette,
}: {
  episode: Episode;
  season: number;
  progress: number;
  remaining: string | null;
  backdrop: string;
  palette: AuraPalette;
}) {
  // Hasta el player (fase 7) el episodio se lee, no se reproduce: en TV igual recibe foco
  // para recorrer la temporada con el control.
  const { ref } = useTvFocusable<HTMLElement>({ focusKey: `episodes:${episode.id}` });
  const label = [
    `Episodio ${episode.number}: ${episode.name}`,
    `${episode.durationMinutes} min`,
    progress >= 1 ? "visto" : remaining,
  ]
    .filter(Boolean)
    .join(". ");
  return (
    <article
      ref={ref}
      tabIndex={-1}
      aria-label={label}
      className="group/episode flex w-72 flex-col gap-2 rounded-lg outline-none tv:w-[23rem] desktop:w-80"
    >
      <div className="relative aspect-video overflow-hidden rounded-lg bg-surface-2 ring-aura-1 transition-shadow group-data-[focused=true]/episode:shadow-glow-md group-data-[focused=true]/episode:ring-2">
        <Image
          src={episode.still ?? backdrop}
          alt=""
          fill
          sizes={CARD_SIZES.landscape}
          placeholder={auraPlaceholder(palette)}
          className={cn("object-cover", !episode.still && "opacity-60")}
        />
        <div className="absolute inset-0 bg-linear-to-t from-bg/80 via-transparent to-transparent" />
        <span className="absolute bottom-3 left-3 font-display text-lead font-semibold text-text-primary">
          {season > 0 ? `T${season} · E${episode.number}` : `E${episode.number}`}
        </span>
        <span className="absolute right-3 bottom-3 rounded-sm bg-bg/70 px-1.5 py-0.5 text-caption text-text-primary">
          {episode.durationMinutes} min
        </span>
        {progress > 0 && (
          <ProgressBar
            value={progress * 100}
            size="thin"
            label={`Progreso de ${episode.name}`}
            className="absolute inset-x-0 bottom-0"
          />
        )}
      </div>
      <h3 className="text-body font-semibold text-text-primary">{episode.name}</h3>
      {remaining && <p className="text-caption text-aura-1">{remaining}</p>}
      {episode.synopsis && (
        <p className="line-clamp-2 text-caption text-text-secondary">{episode.synopsis}</p>
      )}
    </article>
  );
}
