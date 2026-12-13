"use client";

import { CircleCheck, CircleDashed } from "lucide-react";

import { useCopy } from "@/components/i18n/locale-provider";
import type { PlanItem } from "@/lib/signs/planner";
import { cn } from "@/lib/utils/cn";

import { signsCopy } from "./copy";

/** Lo que se muestra debajo del personaje: la palabra en curso y, si deletrea, la letra. */
export interface SignCaptionData {
  readonly text: string;
  readonly gloss: string;
  readonly reviewed: boolean;
  /** Letras del deletreo (vacío si es una seña). */
  readonly letters: readonly string[];
  /** Letra en curso (−1 si no deletrea). */
  readonly letter: number;
}

/** Rótulo de una seña del plan en el instante `time`. */
export function captionFor(item: PlanItem, time: number): SignCaptionData {
  let letter = -1;
  item.letters.forEach((entry, index) => {
    if (time >= entry.start) letter = index;
  });
  return {
    text: item.text,
    gloss: item.gloss,
    reviewed: item.reviewed,
    letters: item.letters.map((entry) => entry.char),
    letter,
  };
}

export const sameCaption = (a: SignCaptionData | null, b: SignCaptionData | null) =>
  a === b || (a !== null && b !== null && a.text === b.text && a.letter === b.letter);

/** Marca de revisión de una seña: revisada por la comunidad o todavía borrador. */
export function ReviewBadge({ reviewed, className }: { reviewed: boolean; className?: string }) {
  const t = useCopy(signsCopy);
  const Icon = reviewed ? CircleCheck : CircleDashed;
  return (
    <span
      data-reviewed={reviewed}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.7rem] font-semibold whitespace-nowrap",
        reviewed ? "bg-success/20 text-success" : "bg-warning/16 text-warning",
        className,
      )}
    >
      <Icon aria-hidden className="size-3" />
      {reviewed ? t.reviewed : t.unreviewed}
    </span>
  );
}

/**
 * La palabra que se está señando, bien legible, con su marca de revisión. En un deletreo
 * muestra las letras y resalta la que está en la mano.
 */
export function SignCaption({
  caption,
  placeholder,
  compact = false,
  className,
}: {
  caption: SignCaptionData | null;
  placeholder?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      data-sign-caption={caption?.text ?? ""}
      data-sign-letter={
        caption && caption.letter >= 0 ? caption.letters[caption.letter] : undefined
      }
      aria-live="off"
      className={cn(
        "flex min-w-0 flex-col items-center gap-1 text-center",
        compact ? "min-h-11" : "min-h-20",
        className,
      )}
    >
      {caption ? (
        <>
          {caption.letters.length > 0 ? (
            <p
              className={cn(
                "flex flex-wrap justify-center font-display font-bold tracking-wide",
                compact ? "text-body" : "text-title",
              )}
            >
              <span className="sr-only">{caption.text}</span>
              {caption.letters.map((char, index) => (
                <span
                  aria-hidden
                  key={index}
                  className={cn(
                    "rounded-sm px-[0.12em] uppercase",
                    index === caption.letter
                      ? "bg-aura-1 text-bg"
                      : index < caption.letter
                        ? "text-text-primary"
                        : "text-text-secondary/60",
                  )}
                >
                  {char}
                </span>
              ))}
            </p>
          ) : (
            <p
              className={cn(
                "max-w-full truncate font-display font-bold",
                compact ? "text-body" : "text-title",
              )}
            >
              {caption.text}
            </p>
          )}
          <ReviewBadge reviewed={caption.reviewed} />
        </>
      ) : (
        placeholder && <p className="text-caption text-text-secondary">{placeholder}</p>
      )}
    </div>
  );
}
