"use client";

import { ArrowLeft, LoaderCircle } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { auraGlow } from "@/lib/aura";
import type { TitleSummary } from "@/lib/content/types";
import { episodeLabel } from "@/lib/library/types";
import { findEpisode, nextEpisode, PROGRESS_PARAM, type EpisodeRef } from "@/lib/player/playback";
import {
  getProgress,
  isFinished,
  resumePosition,
  saveProgress,
  type WatchRecord,
} from "@/lib/player/progress";
import { useHydrated } from "@/lib/utils/use-hydrated";

import { VideoPlayer, type NextUp } from "./video-player";

export interface WatchScreenProps {
  title: TitleSummary;
  /** Stream de la película (en series, el de cada episodio). */
  streamUrl: string | null;
  /** Episodios en orden de emisión (vacío en películas). */
  episodes: EpisodeRef[];
  comingSoon: boolean;
}

/**
 * Pantalla de reproducción. El episodio (`?t=&e=`) y el punto de reanudación salen de la
 * URL y del progreso guardado en el dispositivo, así que se deciden en el navegador: el
 * HTML estático muestra el fondo del título hasta hidratar.
 */
export function WatchScreen(props: WatchScreenProps) {
  const hydrated = useHydrated();
  const router = useRouter();
  const { slug } = props.title;
  const exit = useCallback(() => {
    if (window.history.length > 1) router.back();
    else router.push(`/title/${slug}`);
  }, [router, slug]);

  if (!hydrated) return <WatchSplash title={props.title} />;
  return <WatchSession {...props} onExit={exit} />;
}

/** Fondo del título con un indicador de carga (antes de hidratar o mientras carga la ruta). */
export function WatchSplash({
  title,
}: {
  title: Pick<TitleSummary, "images" | "palette" | "name">;
}) {
  return (
    <div
      role="status"
      aria-label={`Cargando ${title.name}`}
      className="fixed inset-0 z-[70] grid place-items-center overflow-hidden bg-black"
    >
      <Image
        src={title.images.backdrop}
        alt=""
        fill
        sizes="100vw"
        className="[transform:scale(1.05)] object-cover opacity-35 blur-sm"
      />
      <div
        aria-hidden
        className="absolute inset-0 mix-blend-screen"
        style={{ backgroundImage: auraGlow(title.palette, 0.3) }}
      />
      <LoaderCircle aria-hidden className="relative size-14 animate-spin text-text-primary" />
    </div>
  );
}

interface Session {
  episode: EpisodeRef | null;
  /** Segundo guardado en el dispositivo. */
  start: number;
  /** Sin nada guardado: avance (0–1) que trae el link, p. ej. desde "Seguir viendo". */
  fraction: number;
}

const sameEpisode = (record: WatchRecord, episode: EpisodeRef | null) =>
  episode
    ? record.episode?.season === episode.season && record.episode.number === episode.number
    : record.episode === null;

/** Qué ver y desde dónde: el episodio de la URL, o el último que se vio (o el siguiente). */
function initialSession(slug: string, episodes: readonly EpisodeRef[]): Session {
  const query = new URLSearchParams(window.location.search);
  const season = Number(query.get("t")) || null;
  const number = Number(query.get("e")) || null;
  const saved = getProgress(slug);

  let episode: EpisodeRef | null = null;
  if (episodes.length > 0) {
    if (season !== null && number !== null) {
      episode = findEpisode(episodes, season, number);
    } else if (saved?.episode) {
      const last = findEpisode(episodes, saved.episode.season, saved.episode.number);
      const done = isFinished(saved.position, saved.duration);
      episode = (done && last ? nextEpisode(episodes, last) : null) ?? last;
    } else {
      episode = episodes[0] ?? null;
    }
  }
  const known = saved !== null && sameEpisode(saved, episode);
  const percent = Number(query.get(PROGRESS_PARAM));
  return {
    episode,
    start: known ? resumePosition(saved) : 0,
    fraction: !known && percent > 0 && percent < 100 ? percent / 100 : 0,
  };
}

function WatchSession({
  title,
  streamUrl,
  episodes,
  comingSoon,
  onExit,
}: WatchScreenProps & { onExit: () => void }) {
  const [session, setSession] = useState(() => initialSession(title.slug, episodes));
  const { episode } = session;
  const src = episodes.length > 0 ? (episode?.streamUrl ?? null) : streamUrl;
  const following = episode ? nextEpisode(episodes, episode) : null;

  const onProgress = useCallback(
    (position: number, duration: number) => {
      saveProgress({
        slug: title.slug,
        title,
        episode: episode
          ? { season: episode.season, number: episode.number, name: episode.name }
          : null,
        position,
        duration,
        updatedAt: Date.now(),
      });
    },
    [title, episode],
  );

  const next: NextUp | null =
    following && following.streamUrl
      ? {
          label: episodeLabel(following),
          name: following.name,
          still: following.still ?? title.images.backdrop,
          onPlay: () => {
            setSession({ episode: following, start: 0, fraction: 0 });
            // Sin navegar: el player sigue montado (y en pantalla completa).
            window.history.replaceState(null, "", `?t=${following.season}&e=${following.number}`);
          },
        }
      : null;

  if (!src || comingSoon) {
    return (
      <div className="fixed inset-0 z-[70] grid place-items-center bg-black px-6">
        <div className="flex max-w-md flex-col items-center gap-4 text-center">
          <p className="font-display text-title font-semibold">{title.name}</p>
          <p className="text-body text-text-secondary">
            {comingSoon
              ? "Todavía no se estrenó. Activá el recordatorio en la ficha y te avisamos."
              : "Este título no está disponible para ver ahora."}
          </p>
          <FocusableButton
            focusKey="watch:unavailable-back"
            initialFocus
            onClick={onExit}
            className={buttonVariants({ variant: "secondary" })}
          >
            <ArrowLeft aria-hidden />
            Volver
          </FocusableButton>
        </div>
      </div>
    );
  }

  return (
    <VideoPlayer
      src={src}
      title={title.name}
      subtitle={episode ? `${episodeLabel(episode)} · ${episode.name}` : null}
      palette={title.palette}
      poster={episode?.still ?? title.images.backdrop}
      startTime={session.start}
      startFraction={session.fraction}
      next={next}
      onExit={onExit}
      onProgress={onProgress}
    />
  );
}
