"use client";

import type { LucideIcon } from "lucide-react";
import { motion, type Variants } from "motion/react";
import { createContext, use, type ReactNode } from "react";

import { durationSec, easing, enter } from "@/lib/motion/tokens";
import type { Highlighted } from "@/lib/pitch/content";
import { highlightParts } from "@/lib/pitch/slides";
import { cn } from "@/lib/utils/cn";

/** Movimiento reducido o equipo `lite`: los bloques solo se funden. */
export const CalmContext = createContext(false);

function revealVariants(calm: boolean): Variants {
  if (calm) {
    const fade = { duration: durationSec.reduced, ease: "linear" } as const;
    return {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: fade },
      exit: { opacity: 0, transition: fade },
    };
  }
  return {
    hidden: { opacity: 0, y: 14, filter: `blur(${enter.blur}px)` },
    visible: {
      opacity: 1,
      y: 0,
      filter: "blur(0px)",
      transition: { duration: durationSec.slow, ease: easing.emphasized },
    },
    exit: { opacity: 0, transition: { duration: durationSec.fast, ease: easing.exit } },
  };
}

const REVEAL = {
  div: motion.div,
  li: motion.li,
  p: motion.p,
  h3: motion.h3,
  h4: motion.h4,
  ul: motion.ul,
  ol: motion.ol,
  figure: motion.figure,
} as const;

export interface RevealProps {
  as?: keyof typeof REVEAL;
  className?: string;
  children?: ReactNode;
  role?: string;
  lang?: string;
  "aria-label"?: string;
}

/**
 * Bloque de una diapositiva que entra escalonado con sus hermanos: la diapositiva reparte los
 * tiempos (staggerChildren) y cada bloque sube 14 px y se enfoca.
 */
export function Reveal({ as = "div", className, children, ...props }: RevealProps) {
  const calm = use(CalmContext);
  const Tag = REVEAL[as];
  return (
    <Tag variants={revealVariants(calm)} className={className} {...props}>
      {children}
    </Tag>
  );
}

/** Texto con las palabras clave pintadas con el degradé de marca. */
export function Highlight({ value }: { value: Highlighted }) {
  return (
    <>
      {highlightParts(value.text, value.highlight).map((part, i) =>
        part.highlight ? (
          <span key={i} className="text-aura [box-decoration-break:clone]">
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

/** Título de diapositiva: grande en desktop, contenido en TV (la raíz ya es 150 %). */
export const slideTitleClass =
  "font-display text-[clamp(1.75rem,1.1rem+2.5vw,3.25rem)] leading-[1.08] font-semibold tracking-[-0.02em] text-balance tv:text-[2rem]";

export const cardTitleClass = "font-display text-lead leading-snug font-semibold text-text-primary";

export function SlideHeader({
  eyebrow,
  title,
  subtitle,
  aside,
  center = false,
}: {
  eyebrow: ReactNode;
  title: Highlighted;
  subtitle?: string;
  /** Algo chico al lado del sobretítulo (p. ej. "1/3"). */
  aside?: ReactNode;
  center?: boolean;
}) {
  return (
    <div className={cn("flex flex-col gap-3", center && "items-center text-center")}>
      <Reveal as="p" className="flex items-center gap-3 eyebrow text-aura-1">
        <span>{eyebrow}</span>
        {aside}
      </Reveal>
      <Reveal as="h3" className={cn(slideTitleClass, "max-w-5xl tv:max-w-none")}>
        <Highlight value={title} />
      </Reveal>
      {subtitle && (
        <Reveal as="p" className="max-w-4xl text-lead text-text-secondary">
          {subtitle}
        </Reveal>
      )}
    </div>
  );
}

/** Tarjeta de vidrio sin blur (el fondo del pitch es opaco). `keyed` la destaca con el aura. */
export function Card({
  as = "div",
  keyed = false,
  className,
  children,
}: {
  as?: RevealProps["as"];
  keyed?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Reveal
      as={as}
      className={cn(
        "glass-flat rounded-lg p-5 sm:p-6",
        keyed && "inset-ring inset-ring-aura-1/45",
        className,
      )}
    >
      {keyed && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-linear-to-b from-aura-1/14 via-aura-2/4 to-transparent"
        />
      )}
      {children}
    </Reveal>
  );
}

export function IconBadge({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-md bg-linear-to-br from-aura-1/22 to-aura-3/22 text-aura-1 inset-ring inset-ring-white/12",
        className,
      )}
    >
      <Icon className="size-5" />
    </span>
  );
}

/** Número de orden en monoespaciada con el degradé ("01", "02"…). */
export function Index({ value, className }: { value: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("text-aura font-mono text-caption font-semibold tabular-nums", className)}
    >
      {String(value).padStart(2, "0")}
    </span>
  );
}
