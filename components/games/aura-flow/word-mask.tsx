"use client";

import { useState, type ComponentProps } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

export interface WordMaskProps extends Omit<ComponentProps<"p">, "children"> {
  /** Máscara del servidor (`__e__`: guion bajo por letra oculta) o la palabra revelada. */
  text: string;
  size?: "md" | "xl";
}

const copy = defineCopy({
  es: {
    label: (letters: number, spoken: string): string =>
      `Palabra de ${letters} ${letters === 1 ? "letra" : "letras"}: ${spoken}`,
    blank: "guion ",
  },
  en: {
    label: (letters, spoken) => `${letters}-letter word: ${spoken}`,
    blank: "blank ",
  },
});

/** Separación entre las letras que giran juntas (revelación de la palabra entera). */
const FLIP_STAGGER_MS = 55;

/** Posiciones que pasaron de oculta a letra entre una máscara y la siguiente. */
export function newlyRevealed(previous: string, next: string): number[] {
  const before = Array.from(previous);
  const after = Array.from(next);
  if (before.length !== after.length) return [];
  return after.flatMap((char, i) => (before[i] === "_" && char !== "_" ? [i] : []));
}

/**
 * La palabra a adivinar como casilleros: una raya por letra oculta, las letras reveladas por
 * pistas en su lugar y un hueco entre palabras. Así se cuentan las letras de un vistazo.
 * Cada letra nueva (pista o revelación final) aparece con un giro corto, en secuencia.
 */
export function WordMask({ text, size = "md", className, ...rest }: WordMaskProps) {
  const t = copy[useLocale()];
  const [shown, setShown] = useState(text);
  const [fresh, setFresh] = useState<readonly number[]>([]);
  if (text !== shown) {
    setShown(text);
    setFresh(newlyRevealed(shown, text));
  }

  const chars = Array.from(text);
  const letters = chars.filter((char) => char !== " ").length;
  return (
    <p
      role="group"
      aria-label={t.label(letters, text.replaceAll("_", t.blank))}
      className={cn(
        "flex flex-wrap items-end justify-center font-display font-semibold",
        size === "xl" ? "gap-[0.6vw] text-[min(3.4vw,6vh)]" : "gap-1.5 text-title",
        className,
      )}
      {...rest}
    >
      {chars.map((char, index) => {
        if (char === " ") {
          return (
            <span key={index} aria-hidden className={size === "xl" ? "w-[1.2vw]" : "w-3"}>
              {" "}
            </span>
          );
        }
        const order = fresh.indexOf(index);
        return (
          <span
            key={index}
            aria-hidden
            data-fresh={order >= 0 || undefined}
            className={cn(
              "grid w-[0.9em] place-items-center leading-tight",
              char === "_"
                ? "border-b-[0.12em] border-text-secondary/70 text-transparent"
                : "border-b-[0.12em] border-text-secondary/30 text-text-primary",
              order >= 0 && "animate-letter-flip",
            )}
            style={order >= 0 ? { animationDelay: `${order * FLIP_STAGGER_MS}ms` } : undefined}
          >
            {char}
          </span>
        );
      })}
    </p>
  );
}
