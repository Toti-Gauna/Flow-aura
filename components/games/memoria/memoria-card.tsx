"use client";

import { Check, Sparkles } from "lucide-react";
import Image from "next/image";
import { useState, type KeyboardEventHandler } from "react";

import { FocusableButton } from "@/components/tv";
import type { AuraPalette } from "@/lib/aura";
import { cn } from "@/lib/utils/cn";

export interface MemoriaTitle {
  slug: string;
  name: string;
  year: number;
  poster: string;
  palette: AuraPalette;
}

/** Cara de la carta sin imagen: degradé determinista con la paleta del título. */
export function faceGradient([a, b, c]: AuraPalette): string {
  return [
    `radial-gradient(120% 80% at 100% 0%, ${b} 0%, transparent 60%)`,
    `radial-gradient(110% 90% at 0% 100%, ${c} 0%, transparent 65%)`,
    `linear-gradient(160deg, color-mix(in oklab, ${a} 80%, #07070b), color-mix(in oklab, ${a} 35%, #07070b))`,
  ].join(", ");
}

/**
 * Una carta de Memoria. Boca abajo muestra el dorso de Aura; boca arriba, el póster del
 * título sobre un degradé con su paleta y su nombre: si la imagen no carga, la carta se ve
 * completa igual. El giro es 3D y respeta el movimiento reducido (cambia sin animación).
 */
export function MemoriaCard({
  index,
  title,
  faceUp,
  matched,
  missed,
  label,
  initialFocus,
  onFlip,
  onKeyDown,
}: {
  index: number;
  /** El título de la carta; `undefined` mientras no se repartió el mazo. */
  title: MemoriaTitle | undefined;
  faceUp: boolean;
  matched: boolean;
  /** Es una de las dos que no coincidieron (se están por tapar). */
  missed: boolean;
  label: string;
  initialFocus?: boolean;
  onFlip: (index: number) => void;
  onKeyDown?: KeyboardEventHandler<HTMLButtonElement>;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <FocusableButton
      focusKey={`memoria:card:${index}`}
      initialFocus={initialFocus}
      data-card={index}
      data-state={matched ? "matched" : faceUp ? "up" : "down"}
      aria-label={label}
      aria-disabled={matched || undefined}
      onClick={() => onFlip(index)}
      onKeyDown={onKeyDown}
      className={cn(
        "group/card relative aspect-[2/3] w-full rounded-md outline-none [perspective:900px]",
        "transition-transform duration-(--duration-fast) ease-(--ease-standard)",
        "focus-visible:scale-[1.04] active:scale-[0.97] hover:data-[state=down]:scale-[1.04]",
        "data-[focused=true]:z-10 data-[focused=true]:scale-[1.08]",
      )}
    >
      <span
        className="relative block size-full transition-transform duration-500 ease-(--ease-emphasized) [transform-style:preserve-3d] motion-reduce:transition-none"
        style={{ transform: faceUp ? "rotateY(180deg)" : undefined }}
      >
        {/* Dorso */}
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 grid place-items-center overflow-hidden rounded-md ring-1 ring-white/14 [backface-visibility:hidden]",
            "bg-[linear-gradient(155deg,#241a44,#0e0e16_55%,#10202a)]",
            "group-hover/card:ring-white/45 group-focus-visible/card:ring-2 group-focus-visible/card:ring-white group-data-[focused=true]/card:ring-3 group-data-[focused=true]/card:ring-white",
          )}
        >
          <span
            className="absolute inset-0 opacity-70"
            style={{
              backgroundImage:
                "repeating-radial-gradient(circle at 50% 50%, rgb(255 255 255 / 0.07) 0 1px, transparent 1px 14%)",
            }}
          />
          <span className="absolute inset-x-0 top-0 h-1/2 bg-linear-to-b from-white/10 to-transparent" />
          <Sparkles className="relative size-[34%] text-white/45" strokeWidth={1.25} />
        </span>
        {/* Frente */}
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 flex [transform:rotateY(180deg)] flex-col justify-end overflow-hidden rounded-md ring-1 ring-white/25 [backface-visibility:hidden]",
            "group-focus-visible/card:ring-2 group-focus-visible/card:ring-white group-data-[focused=true]/card:ring-3 group-data-[focused=true]/card:ring-white",
            matched && "ring-2 ring-brand-teal",
            missed && "ring-2 ring-danger/80",
          )}
          style={title ? { backgroundImage: faceGradient(title.palette) } : undefined}
        >
          {title && (
            <>
              <span className="absolute inset-x-0 top-0 h-1/2 bg-linear-to-b from-white/14 to-transparent" />
              <span className="relative flex flex-col gap-0.5 bg-linear-to-t from-black/70 to-transparent p-[8%] pt-[30%] text-left">
                <span className="line-clamp-3 font-display text-[clamp(0.6875rem,1.6cqw+0.5rem,1.125rem)] leading-[1.1] font-bold text-white">
                  {title.name}
                </span>
                <span className="text-[0.6875rem] text-white/75 tabular-nums">{title.year}</span>
              </span>
              {/* El póster tapa el degradé cuando carga; si falla, queda el degradé. */}
              {faceUp && title.poster && !broken && (
                <Image
                  src={title.poster}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 30vw, 12rem"
                  draggable={false}
                  onError={() => setBroken(true)}
                  className="object-cover"
                />
              )}
            </>
          )}
          {matched && (
            <span className="absolute top-[6%] right-[8%] grid size-6 place-items-center rounded-full bg-brand-teal text-bg">
              <Check className="size-4" strokeWidth={3} />
            </span>
          )}
        </span>
      </span>
    </FocusableButton>
  );
}
