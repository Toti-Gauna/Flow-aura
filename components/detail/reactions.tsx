"use client";

import { Heart, ThumbsDown, ThumbsUp, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";

import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton } from "@/components/tv";
import { REACTIONS, reactionCounts, useReaction, type Reaction } from "@/lib/library/reactions";
import { spring } from "@/lib/motion/tokens";
import { cn } from "@/lib/utils/cn";

const META: Record<Reaction, { label: string; icon: LucideIcon }> = {
  dislike: { label: "No es para mí", icon: ThumbsDown },
  like: { label: "Me gusta", icon: ThumbsUp },
  love: { label: "Me encanta", icon: Heart },
};

const count = new Intl.NumberFormat("es-AR", { notation: "compact" });

/** Reacciones al título: una por perfil, se puede cambiar o quitar. */
export function Reactions({ slug, name }: { slug: string; name: string }) {
  const [mine, choose] = useReaction(slug);
  const reduce = usePrefersReducedMotion();
  const counts = reactionCounts(slug, mine);
  return (
    <div role="group" aria-label={`¿Qué te pareció ${name}?`} className="flex flex-wrap gap-2">
      {REACTIONS.map((reaction) => {
        const { label, icon: Icon } = META[reaction];
        const active = mine === reaction;
        return (
          <FocusableButton
            key={reaction}
            focusKey={`reactions:${reaction}`}
            aria-pressed={active}
            aria-label={`${label} (${count.format(counts[reaction])})`}
            onClick={() => choose(reaction)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-body outline-offset-2 transition-colors",
              active
                ? "border-aura-1 bg-aura-1/15 text-text-primary"
                : "border-white/12 text-text-secondary hover:text-text-primary",
              "data-[focused=true]:shadow-glow-sm data-[focused=true]:outline-2 data-[focused=true]:outline-aura-1",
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
            <span aria-hidden>{label}</span>
            <span aria-hidden className="text-caption text-text-secondary tabular-nums">
              {count.format(counts[reaction])}
            </span>
          </FocusableButton>
        );
      })}
    </div>
  );
}
