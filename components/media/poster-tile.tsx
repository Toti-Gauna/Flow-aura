"use client";

import Image from "next/image";
import Link from "next/link";

import { useTvFocusable } from "@/components/tv";
import { auraStyle } from "@/lib/aura";
import type { TitleSummary } from "@/lib/content/types";
import { cn } from "@/lib/utils/cn";

export interface PosterTileProps {
  title: TitleSummary;
  /** Rail al que pertenece: forma la clave de foco estable (`<rail>:<slug>`). */
  railId: string;
  initialFocus?: boolean;
  /** Carga prioritaria (pósters visibles al entrar). */
  priority?: boolean;
}

/**
 * Póster navegable: lleva a la ficha del título. Con foco (TV) o hover (desktop) crece y
 * brilla con el aura del propio título. La card completa (calidad, progreso, preview) llega
 * con los rails de la Home.
 */
export function PosterTile({ title, railId, initialFocus, priority }: PosterTileProps) {
  const { ref } = useTvFocusable<HTMLAnchorElement>({
    focusKey: `${railId}:${title.slug}`,
    initialFocus,
  });

  return (
    <Link
      ref={ref}
      href={`/title/${title.slug}`}
      style={auraStyle(title.palette)}
      className={cn(
        "group/poster relative block aspect-[2/3] w-32 overflow-hidden rounded-lg bg-surface-2 sm:w-40 tv:w-52 desktop:w-44",
        "transition-[transform,box-shadow] duration-(--duration-fast) ease-(--ease-standard)",
        "hover:scale-[1.04] hover:shadow-glow-md focus-visible:scale-[1.06]",
        "data-[focused=true]:scale-[1.08] data-[focused=true]:shadow-glow-md data-[focused=true]:outline-3 data-[focused=true]:outline-offset-3 data-[focused=true]:outline-(--aura-1)",
      )}
    >
      <Image
        src={title.images.poster}
        alt=""
        fill
        sizes="(min-width: 1024px) 11rem, 10rem"
        priority={priority}
        className="object-cover"
      />
      <span className="sr-only">
        {title.name}, {title.year}
      </span>
    </Link>
  );
}
