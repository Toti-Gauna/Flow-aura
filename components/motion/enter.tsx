"use client";

import { motion, type HTMLMotionProps } from "motion/react";

import { enterVariants, type EnterAxis } from "@/lib/motion/presets";

import { usePrefersReducedMotion } from "./use-reduced-motion";

export interface EnterProps extends Omit<
  HTMLMotionProps<"div">,
  "variants" | "initial" | "animate" | "exit" | "whileInView"
> {
  axis?: EnterAxis;
  offset?: number;
  /** Retardo en segundos. */
  delay?: number;
  /** "mount" anima al montar; "inView" cuando entra en pantalla (una sola vez). */
  trigger?: "mount" | "inView";
}

/** Entrada estándar: opacity + desplazamiento corto + blur → nítido. */
export function Enter({ axis, offset, delay, trigger = "mount", ...props }: EnterProps) {
  const reduce = usePrefersReducedMotion();
  const variants = enterVariants(reduce, { axis, offset, delay });
  const play =
    trigger === "inView"
      ? { whileInView: "visible", viewport: { once: true, amount: 0.3 } }
      : { animate: "visible" };
  return <motion.div variants={variants} initial="hidden" exit="exit" {...play} {...props} />;
}
