"use client";

import { motion, type HTMLMotionProps } from "motion/react";

import { enterVariants, staggerVariants, type EnterAxis } from "@/lib/motion/presets";
import { stagger } from "@/lib/motion/tokens";

import { usePrefersReducedMotion } from "./use-reduced-motion";

type ChoreographyProps = Omit<
  HTMLMotionProps<"div">,
  "variants" | "initial" | "animate" | "exit" | "whileInView"
>;

export interface StaggerProps extends ChoreographyProps {
  /** Intervalo entre hijos en segundos; se limita a 40–60 ms. */
  gap?: number;
  trigger?: "mount" | "inView";
}

/** Contenedor que escalona la entrada de cada <StaggerItem>. */
export function Stagger({ gap = stagger.min, trigger = "mount", ...props }: StaggerProps) {
  const reduce = usePrefersReducedMotion();
  const play =
    trigger === "inView"
      ? { whileInView: "visible", viewport: { once: true, amount: 0.2 } }
      : { animate: "visible" };
  return (
    <motion.div
      variants={staggerVariants(reduce, gap)}
      initial="hidden"
      exit="exit"
      {...play}
      {...props}
    />
  );
}

export interface StaggerItemProps extends ChoreographyProps {
  axis?: EnterAxis;
  offset?: number;
}

/** Hijo de <Stagger>: hereda el estado del contenedor y entra con el preset estándar. */
export function StaggerItem({ axis, offset, ...props }: StaggerItemProps) {
  const reduce = usePrefersReducedMotion();
  return <motion.div variants={enterVariants(reduce, { axis, offset })} {...props} />;
}
