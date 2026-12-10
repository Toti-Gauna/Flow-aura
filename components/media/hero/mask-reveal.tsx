"use client";

import { motion } from "motion/react";
import { Fragment } from "react";

import { usePrefersReducedMotion } from "@/components/motion";
import { durationSec, easing, stagger } from "@/lib/motion/tokens";

/**
 * Título que aparece palabra por palabra detrás de una máscara: cada palabra sube desde
 * abajo de su propia línea de recorte. Con movimiento reducido, un fundido.
 */
export function MaskReveal({ text, className }: { text: string; className?: string }) {
  const reduce = usePrefersReducedMotion();
  const words = text.split(/\s+/).filter(Boolean);
  if (reduce) {
    return (
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: durationSec.reduced }}
        className={className}
      >
        {text}
      </motion.span>
    );
  }
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      {words.map((word, index) => (
        <Fragment key={`${word}-${index}`}>
          {index > 0 && " "}
          <span
            aria-hidden
            className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-bottom"
          >
            <motion.span
              className="inline-block"
              initial={{ y: "110%" }}
              animate={{ y: 0 }}
              transition={{
                duration: durationSec.slow,
                ease: easing.emphasized,
                delay: 0.12 + index * stagger.max,
              }}
            >
              {word}
            </motion.span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}
