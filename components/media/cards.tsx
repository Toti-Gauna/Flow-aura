"use client";

import { Play } from "lucide-react";
import Image from "next/image";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { Badge, ProgressBar } from "@/components/ui";
import { auraPlaceholder, auraStyle } from "@/lib/aura";
import type { TitleSummary } from "@/lib/content/types";
import { defineCopy } from "@/lib/i18n/copy";
import {
  episodeLabel,
  formatRemaining,
  remainingMinutes,
  watchProgress,
  type ContinueWatching,
} from "@/lib/library/types";
import { watchHref } from "@/lib/player/playback";
import { cn } from "@/lib/utils/cn";

import { CardShell } from "./card-shell";
import { CARD_SIZES } from "./card-sizes";
import { cardLabel, releaseLabel, topQuality } from "./format";
import { ReminderButton } from "./library-actions";

const POSTER_WIDTH = "w-32 sm:w-40 desktop:w-44 tv:w-52";
const LANDSCAPE_WIDTH = "w-72 desktop:w-80 tv:w-[23rem]";

const titleHref = (title: Pick<TitleSummary, "slug">) => `/title/${title.slug}`;

function Art({
  src,
  palette,
  sizes,
  preload,
}: {
  src: string;
  palette: TitleSummary["palette"];
  sizes: string;
  preload?: boolean;
}) {
  return (
    <Image
      src={src}
      alt=""
      fill
      sizes={sizes}
      preload={preload}
      placeholder={auraPlaceholder(palette)}
      draggable={false}
      className="object-cover"
    />
  );
}

const copy = defineCopy({
  es: {
    new: "Nuevo",
    rank: (rank: number) => `Puesto ${rank}`,
    rankNote: (rank: number) => `Puesto ${rank} en Argentina hoy`,
    resume: (name: string) => `Seguir viendo ${name}`,
    progress: (name: string) => `Progreso de ${name}`,
  },
  en: {
    new: "New",
    rank: (rank: number) => `Number ${rank}`,
    rankNote: (rank: number) => `Number ${rank} in Argentina today`,
    resume: (name: string) => `Continue watching ${name}`,
    progress: (name: string) => `${name} progress`,
  },
});

/** Textos de las insignias de la tarjeta, en el orden en que se ven. */
function badgeTexts(title: TitleSummary, newLabel: string): string[] {
  const quality = topQuality(title);
  return [title.isNew ? newLabel : null, quality ?? null].filter((text) => text !== null);
}

/**
 * Nombre accesible de una tarjeta de título: nombre, insignias visibles, tipo y año. Incluye el
 * texto visible en el mismo orden (WCAG 2.5.3).
 */
function useTitleCardLabel(title: TitleSummary): string {
  const t = useCopy(copy);
  const locale = useLocale();
  return cardLabel(title, locale, badgeTexts(title, t.new));
}

function CardBadges({ title }: { title: TitleSummary }) {
  const quality = topQuality(title);
  const t = useCopy(copy);
  if (!title.isNew && !quality) return null;
  return (
    <div className="absolute top-2 right-2 flex flex-col items-end gap-1">
      {title.isNew && (
        <Badge size="sm" variant="new">
          {t.new}
        </Badge>
      )}{" "}
      {quality && (
        <Badge size="sm" variant="quality" className="bg-black/40">
          {quality}
        </Badge>
      )}
    </div>
  );
}

export interface TitleCardProps {
  title: TitleSummary;
  initialFocus?: boolean;
  /** Clave de foco en TV fuera de un rail (dentro de un rail sale del rail). */
  focusKey?: string;
  /** Ocupa el ancho del contenedor (grillas) en vez del ancho fijo de rail. */
  fluid?: boolean;
  /** Arte visible al entrar: se carga con prioridad. */
  preload?: boolean;
}

/** Póster vertical 2:3. */
export function PosterCard({ title, initialFocus, focusKey, fluid, preload }: TitleCardProps) {
  const label = useTitleCardLabel(title);
  return (
    <CardShell
      href={titleHref(title)}
      focusKey={focusKey}
      palette={title.palette}
      label={label}
      initialFocus={initialFocus}
      preview={{ title, href: titleHref(title) }}
      className={cn("aspect-[2/3]", fluid ? "w-full" : POSTER_WIDTH)}
    >
      <Art
        src={title.images.poster}
        palette={title.palette}
        sizes={CARD_SIZES.poster}
        preload={preload}
      />
      <CardBadges title={title} />
    </CardShell>
  );
}

/** Tarjeta horizontal 16:9 con el fondo del título y su nombre. */
export function LandscapeCard({ title, initialFocus, preload }: TitleCardProps) {
  const label = useTitleCardLabel(title);
  return (
    <CardShell
      href={titleHref(title)}
      palette={title.palette}
      label={label}
      initialFocus={initialFocus}
      preview={{ title, href: titleHref(title) }}
      activeScale={1.05}
      className={cn("aspect-video", LANDSCAPE_WIDTH)}
    >
      <Art
        src={title.images.backdrop}
        palette={title.palette}
        sizes={CARD_SIZES.landscape}
        preload={preload}
      />
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-bg/90 to-transparent" />
      <p className="absolute right-4 bottom-3 left-4 line-clamp-2 font-display text-lead font-bold text-text-primary">
        {title.name}{" "}
      </p>
      <CardBadges title={title} />
    </CardShell>
  );
}

/** Capas de la extrusión del número (px por capa en TV, la mitad en mobile). */
const EXTRUDE_LAYERS = 9;
const extrusion = Array.from(
  { length: EXTRUDE_LAYERS },
  (_, index) => `${(index + 1) * 0.9}px ${(index + 1) * 0.9}px 0 var(--aura-2)`,
).join(", ");

/**
 * Número del Top 10 en 3D: cara con el degradé del aura y un canto extruido (capas de
 * `text-shadow` oscurecidas), en perspectiva. Al enfocar la tarjeta gira de frente. Es CSS,
 * así que se ve igual en la TV.
 */
function Top10Numeral({ rank }: { rank: number }) {
  const type =
    "font-display text-[7rem] leading-[0.8] font-black tracking-tighter sm:text-[8.5rem] tv:text-[9rem]";
  return (
    <span
      aria-hidden
      className="pointer-events-none relative -mr-6 block [transform-origin:right_center] [transform:perspective(520px)_rotateY(24deg)] transition-transform duration-500 ease-(--ease-emphasized) select-none group-focus-within/top10:[transform:perspective(520px)_rotateY(6deg)_translateX(-4px)] group-hover/top10:[transform:perspective(520px)_rotateY(6deg)_translateX(-4px)] tv:-mr-8"
    >
      <span
        className={cn(
          type,
          "absolute inset-0 text-transparent [filter:brightness(0.42)_saturate(1.2)]",
        )}
        style={{ textShadow: extrusion }}
      >
        {rank}
      </span>
      <span
        className={cn(
          type,
          "relative block bg-linear-to-b from-white via-(--aura-1) to-(--aura-2) bg-clip-text text-transparent",
        )}
        style={{ WebkitTextStroke: "1.5px rgb(255 255 255 / 0.35)" }}
      >
        {rank}
      </span>
    </span>
  );
}

/** Top 10: número 3D detrás del póster, con los colores del aura del título. */
export function Top10Card({
  title,
  rank,
  initialFocus,
  preload,
}: TitleCardProps & { rank: number }) {
  const t = useCopy(copy);
  const locale = useLocale();
  return (
    <div className="group/top10 relative flex items-end" style={auraStyle(title.palette)}>
      <Top10Numeral rank={rank} />
      <div className="relative">
        <CardShell
          href={titleHref(title)}
          palette={title.palette}
          label={`${t.rank(rank)}: ${cardLabel(title, locale)}`}
          initialFocus={initialFocus}
          preview={{ title, href: titleHref(title), note: t.rankNote(rank) }}
          className={cn("aspect-[2/3]", "w-28 sm:w-36 tv:w-44 desktop:w-40")}
        >
          <Art
            src={title.images.poster}
            palette={title.palette}
            sizes={CARD_SIZES.poster}
            preload={preload}
          />
        </CardShell>
      </div>
    </div>
  );
}

/** Seguir viendo: fondo del título, progreso y tiempo restante. */
export function ContinueWatchingCard({
  entry,
  initialFocus,
  preload,
}: {
  entry: ContinueWatching;
  initialFocus?: boolean;
  preload?: boolean;
}) {
  const { title, episode } = entry;
  const t = useCopy(copy);
  const locale = useLocale();
  const remaining = formatRemaining(remainingMinutes(entry), locale);
  const episodeText = episodeLabel(episode, locale);
  const note = [episodeText, remaining].filter(Boolean).join(" · ");
  return (
    <div className={cn("flex flex-col gap-2", LANDSCAPE_WIDTH)}>
      <CardShell
        href={watchHref(title.slug, episode, watchProgress(entry))}
        palette={title.palette}
        label={`${t.resume(title.name)}${episodeText ? `, ${episodeText}` : ""}. ${remaining}`}
        initialFocus={initialFocus}
        preview={{ title, href: titleHref(title), note }}
        activeScale={1.05}
        className="aspect-video w-full"
      >
        <Art
          src={title.images.backdrop}
          palette={title.palette}
          sizes={CARD_SIZES.landscape}
          preload={preload}
        />
        <div className="absolute inset-0 bg-linear-to-t from-bg/85 via-transparent to-transparent" />
        <span className="absolute top-1/2 left-1/2 grid size-12 [transform:translate(-50%,-50%)] place-items-center rounded-full bg-bg/55 text-text-primary opacity-0 ring-1 ring-white/25 backdrop-blur-sm transition-opacity duration-(--duration-fast) group-hover/card:opacity-100 group-focus-visible/card:opacity-100 group-data-[focused=true]/card:opacity-100 lite:backdrop-blur-none">
          <Play aria-hidden className="size-5 fill-current" />
        </span>
        <p className="absolute right-3 bottom-4 left-3 truncate font-display text-body font-bold text-text-primary">
          {title.name}
        </p>
        <ProgressBar
          value={watchProgress(entry) * 100}
          label={t.progress(title.name)}
          valueText={remaining}
          size="thin"
          className="absolute inset-x-0 bottom-0 rounded-none"
        />
      </CardShell>
      <p className="truncate px-1 text-caption text-text-secondary">
        {episode ? `${episodeText} · ${episode.name}` : remaining}
        {episode && <span className="sr-only">. {remaining}</span>}
      </p>
    </div>
  );
}

/** Próximo estreno: póster, fecha y "Recordarme" (botón aparte, navegable en TV). */
export function UpcomingCard({
  title,
  releaseDate,
  railId,
}: {
  title: TitleSummary;
  releaseDate: string;
  railId: string;
}) {
  const locale = useLocale();
  const release = releaseLabel(releaseDate, locale);
  return (
    <div className={cn("flex flex-col gap-2", POSTER_WIDTH)}>
      <CardShell
        href={titleHref(title)}
        palette={title.palette}
        label={`${cardLabel(title, locale)}. ${release}`}
        preview={{ title, href: titleHref(title), note: release, upcoming: true }}
        className="aspect-[2/3] w-full"
      >
        <Art src={title.images.poster} palette={title.palette} sizes={CARD_SIZES.poster} />
      </CardShell>
      <p className="px-1 text-caption text-aura-1">{release}</p>
      <ReminderButton
        slug={title.slug}
        name={title.name}
        release={release}
        focusKey={`${railId}:${title.slug}:reminder`}
        className="self-start"
      />
    </div>
  );
}
