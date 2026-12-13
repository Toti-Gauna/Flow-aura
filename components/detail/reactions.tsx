"use client";

import { Heart, ThumbsDown, ThumbsUp, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton } from "@/components/tv";
import { defineCopy } from "@/lib/i18n/copy";
import { formatNumber } from "@/lib/i18n/format";
import { REACTIONS, reactionCounts, useReaction, type Reaction } from "@/lib/library/reactions";
import { spring } from "@/lib/motion/tokens";
import { cn } from "@/lib/utils/cn";

const ICONS: Record<Reaction, LucideIcon> = { dislike: ThumbsDown, like: ThumbsUp, love: Heart };

const copy = defineCopy({
  es: {
    labels: { dislike: "No es para mí", like: "Me gusta", love: "Me encanta" },
    question: (name: string) => `¿Qué te pareció ${name}?`,
  },
  en: {
    labels: { dislike: "Not for me", like: "I like it", love: "I love it" },
    question: (name: string) => `What did you think of ${name}?`,
  },
});

/**
 * Reacciones al título: una por perfil, se puede cambiar o quitar. `compact` deja solo los
 * íconos (ficha del título): el texto y el conteo quedan en el nombre accesible y el `title`.
 */
export function Reactions({
  slug,
  name,
  compact = false,
}: {
  slug: string;
  name: string;
  compact?: boolean;
}) {
  const [mine, choose] = useReaction(slug);
  const reduce = usePrefersReducedMotion();
  const counts = reactionCounts(slug, mine);
  const t = useCopy(copy);
  const locale = useLocale();
  const count = (value: number) => formatNumber(locale, value, { notation: "compact" });
  return (
    <div
      role="group"
      aria-label={t.question(name)}
      className={cn("flex flex-wrap", compact ? "gap-2 tv:gap-3 desktop:gap-3" : "gap-2")}
    >
      {REACTIONS.map((reaction) => {
        const label = t.labels[reaction];
        const Icon = ICONS[reaction];
        const active = mine === reaction;
        return (
          <FocusableButton
            key={reaction}
            focusKey={`reactions:${reaction}`}
            aria-pressed={active}
            aria-label={`${label}, ${count(counts[reaction])}`}
            title={compact ? `${label} · ${count(counts[reaction])}` : undefined}
            onClick={() => choose(reaction)}
            className={cn(
              "glass-subtle inline-flex items-center rounded-full text-body outline-offset-2 transition-[color,background-color,box-shadow]",
              compact ? "size-12 justify-center" : "min-h-10 gap-2 px-4",
              active
                ? "bg-aura-1/20 text-text-primary inset-ring inset-ring-aura-1/70"
                : "text-text-secondary hover:bg-white/12 hover:text-text-primary",
              "data-[focused=true]:outline-2 data-[focused=true]:outline-aura-1",
            )}
          >
            <motion.span
              key={String(active)}
              initial={reduce || !active ? false : { scale: 0.6 }}
              animate={{ scale: 1 }}
              transition={spring.snappy}
              className="inline-flex"
            >
              <Icon aria-hidden className={cn("size-5", active && "fill-aura-1 text-aura-1")} />
            </motion.span>
            {!compact && (
              <>
                <span aria-hidden>{label}</span>{" "}
                <span aria-hidden className="text-caption text-text-secondary tabular-nums">
                  {count(counts[reaction])}
                </span>
              </>
            )}
          </FocusableButton>
        );
      })}
    </div>
  );
}
