import type { ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

export interface WordMaskProps extends Omit<ComponentProps<"p">, "children"> {
  /** Máscara del servidor (`__e__`: guion bajo por letra oculta) o la palabra revelada. */
  text: string;
  size?: "md" | "xl";
}

/**
 * La palabra a adivinar como casilleros: una raya por letra oculta, las letras reveladas por
 * pistas en su lugar y un hueco entre palabras. Así se cuentan las letras de un vistazo.
 */
export function WordMask({ text, size = "md", className, ...rest }: WordMaskProps) {
  const chars = Array.from(text);
  const letters = chars.filter((char) => char !== " ").length;
  return (
    <p
      aria-label={`Palabra de ${letters} ${letters === 1 ? "letra" : "letras"}: ${text.replaceAll("_", "guion ")}`}
      className={cn(
        "flex flex-wrap items-end justify-center font-display font-semibold",
        size === "xl" ? "gap-[0.6vw] text-[min(3.4vw,6vh)]" : "gap-1.5 text-title",
        className,
      )}
      {...rest}
    >
      {chars.map((char, index) =>
        char === " " ? (
          <span key={index} aria-hidden className={size === "xl" ? "w-[1.2vw]" : "w-3"} />
        ) : (
          <span
            key={index}
            aria-hidden
            className={cn(
              "grid w-[0.9em] place-items-center leading-tight",
              char === "_"
                ? "border-b-[0.12em] border-text-secondary/70 text-transparent"
                : "border-b-[0.12em] border-text-secondary/30 text-text-primary",
            )}
          >
            {char}
          </span>
        ),
      )}
    </p>
  );
}
