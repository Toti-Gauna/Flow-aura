"use client";

import { ArrowLeft, CalendarClock, CircleSlash } from "lucide-react";
import Image from "next/image";
import { useCallback, useState } from "react";

import { useWatchTracking } from "@/components/gamification/use-watch-tracking";
import { useLocale } from "@/components/i18n/locale-provider";
import { useRouter, useSearchParams } from "@/components/i18n/navigation";
import { PartyOverlay } from "@/components/party/party-overlay";
import { useWatchParty } from "@/components/party/use-watch-party";
import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { VoiceControl } from "@/components/voice/voice-control";
import { auraGlow, auraStyle } from "@/lib/aura";
import type { TitleSummary } from "@/lib/content/types";
import { episodeLabel } from "@/lib/library/types";
import { partyFromSearch, withParty } from "@/lib/party/links";
import {
  findEpisode,
  nextEpisode,
  PROGRESS_PARAM,
  watchHref,
  type EpisodeRef,
} from "@/lib/player/playback";
import {
  getProgress,
  isFinished,
  resumePosition,
  saveProgress,
  type WatchRecord,
} from "@/lib/player/progress";
import { cn } from "@/lib/utils/cn";
import { useHydrated } from "@/lib/utils/use-hydrated";

import { PlayerSpinner } from "./player-spinner";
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
  // De la navegación (no de `window.location`, que en una navegación del cliente todavía
  // tiene la URL anterior mientras se dibuja la página nueva).
  const search = useSearchParams().toString();
  const { slug } = props.title;
  const exit = useCallback(() => {
    if (window.history.length > 1) router.back();
    else router.push(`/title/${slug}`);
  }, [router, slug]);

  if (!hydrated) return <WatchSplash title={props.title} />;
  return (
    <>
      <WatchSession key={slug} {...props} search={search} onExit={exit} />
      {/* El player vive fuera del shell (y de su dock): la voz se monta acá. */}
      <VoiceControl standalone />
    </>
  );
}

/** Fondo del título con un indicador de carga (antes de hidratar o mientras carga la ruta). */
export function WatchSplash({
  title,
}: {
  title: Pick<TitleSummary, "images" | "palette" | "name">;
}) {
  const loading = useLocale() === "en" ? "Loading" : "Cargando";
  return (
    <div
      role="status"
      aria-label={`${loading} ${title.name}`}
      style={auraStyle(title.palette)}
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
      <div
        aria-hidden
        className="absolute inset-0 bg-linear-to-t from-black/80 via-transparent to-black/60"
      />
      <div className="relative flex flex-col items-center gap-6">
        <PlayerSpinner className="tv:size-28" />
        <p className="max-w-[80vw] truncate font-display text-title font-semibold text-white/90">
          {title.name}
        </p>
      </div>
    </div>
  );
}

interface Session {
  /** Watch Party de la URL (`?party=<código>`, `&anfitrion=1` para quien la abrió). */
  party: { code: string; host: boolean } | null;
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
function initialSession(slug: string, episodes: readonly EpisodeRef[], search: string): Session {
  const query = new URLSearchParams(search);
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
    party: partyFromSearch(search),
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
  search,
  onExit,
}: WatchScreenProps & { search: string; onExit: () => void }) {
  const router = useRouter();
  const locale = useLocale();
  const en = locale === "en";
  const [session, setSession] = useState(() => initialSession(title.slug, episodes, search));
  const { episode, party } = session;
  const src = episodes.length > 0 ? (episode?.streamUrl ?? null) : streamUrl;
  const following = episode ? nextEpisode(episodes, episode) : null;

  const part = episode ? `${episode.season}x${episode.number}` : "";
  const watch = useWatchTracking({
    slug: title.slug,
    name: title.name,
    genres: title.genres,
    resumed: session.start > 0,
    part,
    kind: episode ? "episode" : "movie",
    seasonFinale:
      episode !== null &&
      !episodes.some((other) => other.season === episode.season && other.number > episode.number),
  });
  const { progressed } = watch;
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);

  const onProgress = useCallback(
    (position: number, duration: number) => {
      progressed(position, duration);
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
    [title, episode, progressed],
  );

  /** Cambia de episodio sin navegar: el player sigue montado (y en pantalla completa). */
  const playEpisode = (target: EpisodeRef) => {
    setSession({ party, episode: target, start: 0, fraction: 0 });
    const query = `?t=${target.season}&e=${target.number}`;
    window.history.replaceState(null, "", party ? withParty(query, party.code, party.host) : query);
  };

  const next: NextUp | null =
    following && following.streamUrl
      ? {
          label: episodeLabel(following, locale),
          name: following.name,
          still: following.still ?? title.images.backdrop,
          onPlay: () => playEpisode(following),
        }
      : null;

  if (!src || comingSoon) {
    return (
      <div
        style={auraStyle(title.palette)}
        className="fixed inset-0 z-[70] grid place-items-center overflow-hidden bg-black px-6"
      >
        <Image
          src={title.images.backdrop}
          alt=""
          fill
          sizes="100vw"
          className="[transform:scale(1.05)] object-cover opacity-30 blur-sm"
        />
        <div aria-hidden className="absolute inset-0 bg-black/55" />
        <div className="glass-strong relative flex max-w-md flex-col items-center gap-4 rounded-xl p-8 text-center tv:max-w-2xl tv:p-12">
          <span className="grid size-16 place-items-center rounded-full bg-white/10 text-aura-1 inset-ring inset-ring-white/20 [&_svg]:size-7">
            {comingSoon ? <CalendarClock aria-hidden /> : <CircleSlash aria-hidden />}
          </span>
          <p className="font-display text-title font-semibold">{title.name}</p>
          <p className="text-body text-text-secondary">
            {comingSoon
              ? en
                ? "It hasn't premiered yet. Turn on the reminder on its page and we'll let you know."
                : "Todavía no se estrenó. Activá el recordatorio en la ficha y te avisamos."
              : en
                ? "This title isn't available to watch right now."
                : "Este título no está disponible para ver ahora."}
          </p>
          <FocusableButton
            focusKey="watch:unavailable-back"
            initialFocus
            onClick={onExit}
            className={cn(
              buttonVariants({ variant: "secondary" }),
              "data-[focused=true]:[transform:scale(1.06)] data-[focused=true]:ring-3 data-[focused=true]:ring-white",
            )}
          >
            <ArrowLeft aria-hidden />
            {en ? "Back" : "Volver"}
          </FocusableButton>
        </div>
      </div>
    );
  }

  return (
    <VideoPlayer
      onVideoElement={setVideo}
      overlay={
        party
          ? ({ controlsVisible }) => (
              <WatchPartyLayer
                party={party}
                title={title}
                part={part}
                video={video}
                controlsVisible={controlsVisible}
                onPart={(target) => {
                  const found = parsePart(episodes, target);
                  if (found) playEpisode(found);
                }}
                onTitle={(slug, target) => {
                  const [season = 1, number = 1] = target.split("x").map(Number);
                  const at = target ? { season, number } : null;
                  router.push(withParty(watchHref(slug, at), party.code, false));
                }}
              />
            )
          : undefined
      }
      src={src}
      title={title.name}
      subtitle={episode ? `${episodeLabel(episode, locale)} · ${episode.name}` : null}
      palette={title.palette}
      poster={episode?.still ?? title.images.backdrop}
      startTime={session.start}
      startFraction={session.fraction}
      next={next}
      onExit={onExit}
      onProgress={onProgress}
      onWatchTick={watch.tick}
    />
  );
}

/** El episodio de una parte de la Watch Party (`"2x5"`). */
function parsePart(episodes: readonly EpisodeRef[], part: string): EpisodeRef | null {
  const [season, number] = part.split("x").map(Number);
  return season && number ? findEpisode(episodes, season, number) : null;
}

/** La Watch Party del player: conexión, sincronía y su capa. */
function WatchPartyLayer({
  party,
  title,
  part,
  video,
  controlsVisible,
  onPart,
  onTitle,
}: {
  party: { code: string; host: boolean };
  title: TitleSummary;
  part: string;
  video: HTMLVideoElement | null;
  controlsVisible: boolean;
  onPart: (part: string) => void;
  onTitle: (slug: string, part: string) => void;
}) {
  const { phase, members, reactions, react, hostMember } = useWatchParty({
    code: party.code,
    host: party.host,
    slug: title.slug,
    name: title.name,
    part,
    video,
    onPart,
    onTitle,
  });
  return (
    <PartyOverlay
      code={party.code}
      host={party.host}
      phase={phase}
      members={members}
      reactions={reactions}
      hostMember={hostMember}
      controlsVisible={controlsVisible}
      onReact={react}
    />
  );
}
