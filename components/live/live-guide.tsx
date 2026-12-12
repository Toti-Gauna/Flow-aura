"use client";

import { Play, Radio } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import { useWatchTracking } from "@/components/gamification/use-watch-tracking";
import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import {
  liveCopy,
  programProgress,
  programTime,
  programWindow,
  useLiveClock,
} from "@/components/media/live-cards";
import { VideoPlayer } from "@/components/player/video-player";
import { FocusableButton, setFocus } from "@/components/tv";
import { Badge, ProgressBar } from "@/components/ui";
import { auraGradient } from "@/lib/aura";
import { categoryName, type ChannelCategory } from "@/lib/content/mock/channels";
import { daySchedule, daysInRange, type EpgTitle } from "@/lib/content/mock/epg";
import type { Channel, Program } from "@/lib/content/types";
import { defineCopy } from "@/lib/i18n/copy";
import type { Locale } from "@/lib/i18n/locales";
import { liveOffset } from "@/lib/player/playback";
import { cn } from "@/lib/utils/cn";
import { useHydrated } from "@/lib/utils/use-hydrated";

/** Parámetro de la URL con el canal que se está viendo (`/live?canal=aura-uno`). */
const CHANNEL_PARAM = "canal";
/** Cuántos programas muestra la guía por canal (el actual y los siguientes). */
const SHOWN = 4;
const HOUR = 3_600_000;

export interface LiveGuideProps {
  channels: readonly Channel[];
  titles: readonly EpgTitle[];
}

/** Lo que emite un canal desde ahora: el programa en curso primero. */
export function upcomingPrograms(
  channel: Channel,
  at: number,
  titles: readonly EpgTitle[],
  locale: Locale,
  count = SHOWN,
): Program[] {
  const ref = { id: channel.id, slug: channel.slug, category: channel.category as ChannelCategory };
  return daysInRange(new Date(at), new Date(at + 8 * HOUR))
    .flatMap((day) => daySchedule(ref, day, titles, locale))
    .filter((program) => Date.parse(program.endsAt) > at)
    .slice(0, count);
}

const readChannel = () => new URLSearchParams(window.location.search).get(CHANNEL_PARAM);

/**
 * Guía de TV en vivo: filtros por categoría y, por canal, el programa en curso (con su
 * avance) y los que siguen. Elegir un canal abre el player en vivo a pantalla completa
 * (`?canal=` en la URL, así Atrás lo cierra); ahí se hace zapping con las flechas, CH+/CH−
 * o tecleando el número.
 */
const copy = defineCopy({
  es: {
    categories: "Categorías",
    all: "Todos",
    guide: "Guía de canales",
    watch: (parts: readonly string[]) => `Ver canal ${parts.join(", ")}`,
    next: "Después:",
    loading: "Cargando la guía",
  },
  en: {
    categories: "Categories",
    all: "All",
    guide: "Channel guide",
    watch: (parts: readonly string[]) => `Watch channel ${parts.join(", ")}`,
    next: "Up next:",
    loading: "Loading the guide",
  },
});

export function LiveGuide(props: LiveGuideProps) {
  const hydrated = useHydrated();
  if (!hydrated) return <GuideSkeleton />;
  return <Guide {...props} />;
}

function Guide({ channels, titles }: LiveGuideProps) {
  const clock = useLiveClock();
  const t = useCopy(copy);
  const live = useCopy(liveCopy);
  const locale = useLocale();
  const [category, setCategory] = useState<string | null>(null);
  const [watching, setWatching] = useState<string | null>(readChannel);
  const [pushed, setPushed] = useState(false);

  useEffect(() => {
    const onPop = () => {
      setWatching(readChannel());
      setPushed(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (!watching) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [watching]);

  const url = (slug: string | null) => {
    const query = new URLSearchParams(window.location.search);
    if (slug) query.set(CHANNEL_PARAM, slug);
    else query.delete(CHANNEL_PARAM);
    const search = query.toString();
    return `${window.location.pathname}${search ? `?${search}` : ""}`;
  };

  const open = (slug: string) => {
    window.history.pushState(null, "", url(slug));
    setPushed(true);
    setWatching(slug);
  };
  const zap = (slug: string) => {
    window.history.replaceState(null, "", url(slug));
    setWatching(slug);
  };
  const close = () => {
    const slug = watching;
    if (pushed) window.history.back();
    else window.history.replaceState(null, "", url(null));
    setWatching(null);
    setPushed(false);
    if (slug) window.requestAnimationFrame(() => void setFocus(`live:row:${slug}`));
  };

  const ordered = [...channels].sort((a, b) => a.number - b.number);
  const categories = [...new Set(ordered.map((channel) => channel.category))];
  const shown = category ? ordered.filter((channel) => channel.category === category) : ordered;
  const current = watching ? ordered.find((channel) => channel.slug === watching) : undefined;

  const step = (delta: 1 | -1) => {
    if (!current) return;
    const index = ordered.indexOf(current);
    const next = ordered[(index + delta + ordered.length) % ordered.length];
    if (next) zap(next.slug);
  };

  return (
    <>
      <div inert={current !== undefined} className="flex flex-col gap-6 px-(--rail-inset) pb-10">
        <header className="flex flex-col gap-5 pt-6 tv:pt-0 desktop:pt-10">
          <h1 className="flex items-center gap-3 font-display text-headline font-semibold">
            <Radio aria-hidden className="size-[0.8em] text-aura-1" />
            {live.live}
          </h1>
          <div
            role="group"
            aria-label={t.categories}
            data-focus-row
            className="flex flex-wrap gap-2"
          >
            {[null, ...categories].map((item, index) => (
              <FocusableButton
                key={item ?? "all"}
                focusKey={`live:filter:${item ?? "all"}`}
                initialFocus={index === 0 && !watching}
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
                className={cn(
                  "glass-flat min-h-10 rounded-full px-4 text-body font-medium transition-[color,background-color,box-shadow] outline-none tv:min-h-12 tv:px-5",
                  category === item
                    ? "bg-aura-1/24 text-text-primary shadow-glow-sm inset-ring inset-ring-aura-1/70"
                    : "text-text-secondary hover:bg-white/12 hover:text-text-primary",
                  "focus-visible:ring-2 focus-visible:ring-aura-1 data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1",
                )}
              >
                {item === null ? t.all : categoryName(item, locale)}
              </FocusableButton>
            ))}
          </div>
        </header>

        <ul aria-label={t.guide} className="flex flex-col gap-3">
          {shown.map((channel) => (
            <ChannelRow
              key={channel.slug}
              channel={channel}
              programs={clock === null ? [] : upcomingPrograms(channel, clock, titles, locale)}
              clock={clock}
              onWatch={() => open(channel.slug)}
            />
          ))}
        </ul>
      </div>

      {current && clock !== null && (
        <LivePlayer
          channel={current}
          programs={upcomingPrograms(current, clock, titles, locale, 2)}
          clock={clock}
          onStep={step}
          onNumber={(number) => {
            const target = ordered.find((channel) => channel.number === number);
            if (target) zap(target.slug);
          }}
          onExit={close}
        />
      )}
    </>
  );
}

function ChannelRow({
  channel,
  programs,
  clock,
  onWatch,
}: {
  channel: Channel;
  programs: readonly Program[];
  clock: number | null;
  onWatch: () => void;
}) {
  const [now, ...later] = programs;
  const t = useCopy(copy);
  const live = useCopy(liveCopy);
  const locale = useLocale();
  const number = String(channel.number).padStart(2, "0");
  // El nombre accesible repite el texto visible de la fila en el mismo orden (WCAG 2.5.3).
  const label = t.watch([
    `${number} ${channel.name}`,
    live.live,
    ...(now ? [programWindow(now, locale)] : []),
    now?.name ?? channel.name,
    ...later.map((program) => `${programTime(locale, program.startsAt)} ${program.name}`),
  ]);
  return (
    <li data-focus-row>
      <FocusableButton
        focusKey={`live:row:${channel.slug}`}
        onClick={onWatch}
        aria-label={label}
        className={cn(
          "group/row glass-flat relative grid w-full grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-4 overflow-hidden rounded-lg p-3 text-left transition-[background-color,box-shadow] outline-none",
          "tv:grid-cols-[15rem_minmax(0,1.3fr)_minmax(0,2fr)] tv:p-4 desktop:grid-cols-[13rem_minmax(0,1.3fr)_minmax(0,2fr)]",
          "hover:bg-white/8 focus-visible:ring-2 focus-visible:ring-aura-1 data-[focused=true]:bg-surface-3 data-[focused=true]:shadow-glow-md data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1",
        )}
      >
        <span
          aria-hidden
          style={{ backgroundImage: auraGradient(channel.palette, 120) }}
          className="pointer-events-none absolute inset-y-0 left-0 w-48 opacity-15 transition-opacity group-hover/row:opacity-25 group-data-[focused=true]/row:opacity-30"
        />
        <span className="relative flex items-center gap-3">
          <span className="grid size-14 shrink-0 place-items-center rounded-md bg-bg/60 inset-ring inset-ring-white/12">
            <Image src={channel.logo} alt="" width={40} height={40} className="size-10" />
          </span>
          <span className="hidden min-w-0 flex-col tv:flex desktop:flex">
            <span className="text-caption text-text-secondary tabular-nums">{number}</span>{" "}
            <span className="truncate font-display text-body font-semibold">{channel.name}</span>
          </span>
        </span>{" "}
        <span className="relative flex min-w-0 flex-col gap-1.5">
          <span className="flex items-center gap-2">
            <Badge variant="live" size="sm">
              {live.live}
            </Badge>{" "}
            {now && (
              <span className="text-caption text-text-secondary tabular-nums">
                {programWindow(now, locale)}
              </span>
            )}
          </span>{" "}
          <span className="truncate font-display text-lead font-semibold">
            {now?.name ?? channel.name}
          </span>{" "}
          {now && clock !== null && (
            <ProgressBar
              value={programProgress(now, clock) * 100}
              size="thin"
              label={live.progress(now.name)}
              className="max-w-sm"
            />
          )}
        </span>
        <span className="relative hidden min-w-0 gap-2 tv:flex desktop:flex">
          {later.map((program) => (
            <span
              key={program.id}
              className="flex min-w-0 flex-1 flex-col gap-0.5 border-l border-white/10 pl-3"
            >
              <span className="text-caption text-text-secondary tabular-nums">
                {programTime(locale, program.startsAt)}
              </span>{" "}
              <span className="line-clamp-2 text-body text-text-primary/85">
                {program.name}
              </span>{" "}
            </span>
          ))}
        </span>
        <span
          aria-hidden
          className="absolute top-1/2 right-4 grid size-11 [transform:translateY(-50%)] place-items-center rounded-full bg-aura text-bg opacity-0 shadow-glow-sm transition-opacity group-hover/row:opacity-100 group-focus-visible/row:opacity-100 group-data-[focused=true]/row:opacity-100"
        >
          <Play className="size-5 fill-current" />
        </span>
      </FocusableButton>
    </li>
  );
}

const NO_GENRES: readonly string[] = [];

function LivePlayer({
  channel,
  programs,
  clock,
  onStep,
  onNumber,
  onExit,
}: {
  channel: Channel;
  programs: readonly Program[];
  clock: number;
  onStep: (delta: 1 | -1) => void;
  onNumber: (number: number) => void;
  onExit: () => void;
}) {
  const [now, next] = programs;
  const t = useCopy(copy);
  const live = useCopy(liveCopy);
  const locale = useLocale();
  const start = now ? Date.parse(now.startsAt) : clock;
  const watch = useWatchTracking({
    slug: `canal:${channel.slug}`,
    name: channel.name,
    genres: NO_GENRES,
    live: true,
    part: channel.slug,
    kind: null,
  });
  return (
    <VideoPlayer
      src={channel.streamUrl}
      sourceId={channel.slug}
      title={channel.name}
      subtitle={now?.name ?? null}
      palette={channel.palette}
      onExit={onExit}
      onWatchTick={watch.tick}
      live={{
        resolveStart: (duration) => liveOffset(start, Date.now(), duration),
        onChannelStep: onStep,
        onChannelNumber: onNumber,
        info: (
          <div className="flex items-end gap-4 tv:gap-6">
            <span className="glass-subtle grid size-14 shrink-0 place-items-center rounded-lg tv:size-20">
              <Image
                src={channel.logo}
                alt=""
                width={48}
                height={48}
                className="size-10 tv:size-14"
              />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="text-caption text-text-secondary tabular-nums tv:text-body">
                {live.channel(channel.number)} · {categoryName(channel.category, locale)}
                {now && ` · ${programWindow(now, locale)}`}
              </p>
              {now && (
                <ProgressBar
                  value={programProgress(now, clock) * 100}
                  size="thin"
                  label={live.progress(now.name)}
                  className="max-w-xl"
                />
              )}
              {next && (
                <p className="truncate text-caption text-text-secondary tv:text-body">
                  {t.next} <span className="text-text-primary">{next.name}</span>
                </p>
              )}
            </div>
          </div>
        ),
      }}
    />
  );
}

function GuideSkeleton() {
  const t = useCopy(copy);
  return (
    <div
      role="status"
      aria-label={t.loading}
      className="flex flex-col gap-6 px-(--rail-inset) pt-6 pb-10 tv:pt-0 desktop:pt-10"
    >
      <div className="h-12 w-56 animate-pulse rounded-lg bg-surface-2" />
      <div className="flex gap-2">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-10 w-24 animate-pulse rounded-full bg-surface-2" />
        ))}
      </div>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="h-20 animate-pulse rounded-lg bg-surface-2" />
      ))}
    </div>
  );
}
