"use client";

import { Play } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableLink } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import type { TitleSummary } from "@/lib/content/types";
import { episodeLabel, type ContinueWatching } from "@/lib/library/types";
import { playTarget, useProgress } from "@/lib/player/progress";
import { cn } from "@/lib/utils/cn";

export interface PlayButtonProps {
  title: Pick<TitleSummary, "slug" | "name">;
  /** Lo que el perfil demo tiene a medio ver de este título (si el dispositivo no tiene nada). */
  demo?: Pick<ContinueWatching, "episode" | "durationMinutes" | "positionMinutes"> | null;
  focusKey: string;
  initialFocus?: boolean;
  className?: string;
}

/**
 * "Reproducir" o "Reanudar · T1 · E3": abre el player donde corresponde según el progreso
 * guardado en el dispositivo (o la actividad demo). Con algo a medio ver, una línea fina
 * abajo muestra cuánto se vio.
 */
export function PlayButton({
  title,
  demo = null,
  focusKey,
  initialFocus,
  className,
}: PlayButtonProps) {
  const local = useProgress(title.slug);
  const target = playTarget(title.slug, local, demo);
  const locale = useLocale();
  const episode = target.episode ? episodeLabel(target.episode, locale) : "";
  const en = locale === "en";
  const verb = target.resume ? (en ? "Resume" : "Reanudar") : en ? "Play" : "Reproducir";
  return (
    <FocusableLink
      href={target.href}
      focusKey={focusKey}
      initialFocus={initialFocus}
      aria-label={[`${verb} ${title.name}`, episode].filter(Boolean).join(", ")}
      className={cn(
        buttonVariants({ variant: "primary" }),
        "overflow-hidden data-[focused=true]:ring-3 data-[focused=true]:ring-white",
        className,
      )}
    >
      <Play aria-hidden className="fill-current" />
      {verb}
      {episode && <span className="font-medium opacity-70">{episode}</span>}
      {target.resume && (
        <span aria-hidden className="absolute inset-x-3 bottom-1.5 h-0.5 rounded-full bg-bg/20">
          <span
            className="block h-full rounded-full bg-bg/75"
            style={{ width: `${Math.round(target.progress * 100)}%` }}
          />
        </span>
      )}
    </FocusableLink>
  );
}
