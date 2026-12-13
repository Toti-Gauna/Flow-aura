"use client";

import { Clapperboard, Play } from "lucide-react";
import { useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { TrailerVideo } from "@/components/media/trailer-video";
import { FocusableButton } from "@/components/tv";
import { buttonVariants, Dialog, DialogContent, type ButtonVariant } from "@/components/ui";
import { track } from "@/lib/gamification/store";
import { cn } from "@/lib/utils/cn";

/** Id de un video de YouTube (watch?v=, youtu.be/ o embed/), o null si la URL es de otro lado. */
export function youtubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return parsed.pathname.slice(1) || null;
    if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") return parsed.searchParams.get("v");
      const embed = /^\/embed\/([\w-]+)/.exec(parsed.pathname);
      return embed?.[1] ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * "Ver tráiler": abre un diálogo con el video con sonido y controles. Los tráilers de TMDB
 * son de YouTube y se embeben con el dominio sin cookies; el resto va al reproductor propio.
 */
export function TrailerButton({
  url,
  name,
  slug,
  variant = "primary",
  initialFocus = true,
  className,
}: {
  url: string;
  name: string;
  /** Para la misión de los tráilers. */
  slug?: string;
  /** Secundario cuando al lado está "Reproducir". */
  variant?: ButtonVariant;
  /** TV: recibe el foco al llegar (si no hay una acción principal antes). */
  initialFocus?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const youtube = youtubeId(url);
  const en = useLocale() === "en";
  const label = en ? `${name} trailer` : `Tráiler de ${name}`;
  const text = en ? "Watch trailer" : "Ver tráiler";
  return (
    <>
      <FocusableButton
        focusKey="detail:trailer"
        initialFocus={initialFocus}
        onClick={() => {
          setOpen(true);
          if (slug) track({ type: "trailer", slug });
        }}
        title={text}
        className={cn(buttonVariants({ variant }), className)}
      >
        {variant === "primary" ? (
          <Play aria-hidden className="fill-current" />
        ) : (
          <Clapperboard aria-hidden />
        )}
        <span>{text}</span>
      </FocusableButton>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={`${en ? "Trailer" : "Tráiler"}: ${name}`}
          className="max-w-4xl tv:max-w-6xl"
        >
          <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
            {youtube ? (
              <iframe
                title={label}
                src={`https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&rel=0`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="absolute inset-0 size-full"
              />
            ) : (
              <TrailerVideo
                src={url}
                active={open}
                muted={false}
                controls={{ label }}
                className="absolute inset-0 size-full"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
