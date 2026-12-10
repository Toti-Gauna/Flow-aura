"use client";

import { Info, Star } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import { Link } from "@/components/i18n/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { Badge, buttonVariants } from "@/components/ui";
import { auraPlaceholder, auraStyle } from "@/lib/aura";
import { cn } from "@/lib/utils/cn";

import { useGenreNames } from "../catalog-context";
import { TYPE_LABEL, topQuality } from "../format";
import { MyListButton, ReminderButton } from "../library-actions";
import { isPlayableVideo, trailerDelay, useTrailerPolicy } from "../trailer-policy";
import { TrailerVideo } from "../trailer-video";
import type { PreviewItem } from "./types";

/** Espera del mini-trailer dentro de la preview (ya pasaron 450 ms de hover). */
const PREVIEW_TRAILER_MS = 600;
/** En tier balanced el trailer espera un foco prolongado. */
const PREVIEW_LONG_FOCUS_MS = 2000;

/** Contenido de la preview: arte con mini-trailer, acciones rápidas y metadatos. */
export function PreviewBody({ item, onNavigate }: { item: PreviewItem; onNavigate?: () => void }) {
  const { title } = item;
  const genres = useGenreNames(title.genres);
  const quality = topQuality(title);
  const locale = useLocale();
  const en = locale === "en";
  const policy = useTrailerPolicy();
  const delay = isPlayableVideo(title.previewUrl)
    ? trailerDelay(policy, PREVIEW_TRAILER_MS, PREVIEW_LONG_FOCUS_MS)
    : null;
  const [playTrailer, setPlayTrailer] = useState(false);

  useEffect(() => {
    if (delay === null) return;
    const timer = setTimeout(() => setPlayTrailer(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <div style={auraStyle(title.palette)} className="flex flex-col">
      <div className="relative aspect-video overflow-hidden rounded-t-lg bg-surface-2">
        <Image
          src={title.images.backdrop}
          alt=""
          fill
          sizes="24rem"
          placeholder={auraPlaceholder(title.palette)}
          className="object-cover"
        />
        {delay !== null && title.previewUrl && (
          <TrailerVideo
            src={title.previewUrl}
            active={playTrailer}
            className="absolute inset-0 size-full"
          />
        )}
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-surface-1 to-transparent" />
        <p className="absolute right-4 bottom-3 left-4 font-display text-title text-text-primary text-shadow-lg">
          {title.name}
        </p>
      </div>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-2">
          <Link
            href={item.href}
            onClick={onNavigate}
            className={cn(buttonVariants({ variant: "primary", size: "sm" }), "flex-1")}
          >
            <Info aria-hidden />
            {en ? "View details" : "Ver ficha"}
          </Link>
          {item.upcoming ? (
            <ReminderButton
              slug={title.slug}
              name={title.name}
              release={item.note ?? (en ? "Coming soon" : "Próximamente")}
              compact
            />
          ) : (
            <MyListButton title={title} />
          )}
        </div>
        {item.note && <p className="text-caption text-aura-1">{item.note}</p>}
        <div className="flex flex-wrap items-center gap-2 text-caption text-text-secondary">
          <span className="inline-flex items-center gap-1 text-text-primary">
            <Star aria-hidden className="size-3.5 fill-current text-aura-1" />
            {title.score.toFixed(1)}
          </span>
          <span>{title.year}</span>
          <Badge size="sm">{title.maturity}</Badge>
          {quality && (
            <Badge size="sm" variant="quality">
              {quality}
            </Badge>
          )}
          <span>{TYPE_LABEL[locale][title.type]}</span>
        </div>
        {genres.length > 0 && (
          <p className="text-caption text-text-secondary">{genres.join(" · ")}</p>
        )}
      </div>
    </div>
  );
}
