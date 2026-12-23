"use client";

import { motion } from "motion/react";
import { use } from "react";

import { durationSec, easing } from "@/lib/motion/tokens";
import type { TalkCopy } from "@/lib/pitch/talk";
import { cn } from "@/lib/utils/cn";

import { CalmContext, cardTitleClass, Index, Reveal } from "./slide-parts";
import { TalkIcon } from "./talk-icons";

/**
 * Línea de tiempo de una diapositiva de charla: cada punto es una etapa con su ícono propio.
 * En pantallas anchas va en horizontal y la línea se dibuja de izquierda a derecha; en el
 * celular baja en vertical.
 */
export function TalkTimeline({ talk }: { talk: TalkCopy }) {
  const calm = use(CalmContext);
  const cols = talk.points.length;
  // De centro a centro de la primera y la última etapa.
  const inset = `${50 / cols}%`;
  return (
    <ol
      className={cn(
        "relative mt-10 grid gap-7 lg:gap-6 tv:mt-8",
        cols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4",
      )}
      data-pitch-timeline
    >
      <motion.span
        aria-hidden
        variants={{
          hidden: { scaleX: 0, opacity: 0 },
          visible: {
            scaleX: 1,
            opacity: 1,
            transition: calm
              ? { duration: durationSec.reduced, ease: "linear" }
              : { duration: 1.1, ease: easing.emphasized },
          },
        }}
        className="pointer-events-none absolute top-10 hidden h-0.5 origin-left rounded-full bg-linear-to-r from-aura-1 via-aura-2 to-aura-3 lg:top-12 lg:block"
        style={{ left: inset, right: inset }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute top-6 bottom-6 left-10 w-0.5 rounded-full bg-linear-to-b from-aura-1 via-aura-2 to-aura-3 opacity-60 lg:hidden"
      />
      {talk.points.map((point, i) => (
        <Reveal
          as="li"
          key={point.title}
          className="relative flex items-start gap-5 lg:flex-col lg:items-center lg:text-center"
        >
          <span className="relative grid size-20 shrink-0 place-items-center rounded-full bg-[#0c0c16] inset-ring-2 inset-ring-aura-1/45 lg:size-24">
            <span
              aria-hidden
              className="pointer-events-none absolute -inset-3 -z-10 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-aura-1)_30%,transparent),transparent)]"
            />
            {point.icon && <TalkIcon id={point.icon} className="size-11 lg:size-12" />}
          </span>
          <div className="flex flex-col gap-1.5 pt-2 lg:items-center lg:pt-3">
            <Index value={i + 1} />
            <p className={cardTitleClass}>{point.title}</p>
            <p className="max-w-xs text-body text-text-secondary">{point.body}</p>
          </div>
        </Reveal>
      ))}
    </ol>
  );
}
