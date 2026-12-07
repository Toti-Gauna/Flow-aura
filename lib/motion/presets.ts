import { stagger as staggerDelay, type Transition, type Variants } from "motion/react";

import { durationSec, easing, enter, spring, stagger } from "./tokens";

/**
 * Coreografías reutilizables construidas sobre los tokens. Son funciones puras de
 * `reduce` (prefers-reduced-motion): con movimiento reducido todo se convierte en un
 * fade lineal de 120 ms, sin desplazamientos, blur ni stagger.
 */

/** Fade único que reemplaza a cualquier transición con movimiento reducido. */
export const reducedTransition = {
  duration: durationSec.reduced,
  ease: "linear",
} as const satisfies Transition;

export type EnterAxis = "x" | "y";

export interface EnterOptions {
  /** Eje del desplazamiento de entrada. */
  axis?: EnterAxis;
  /** Desplazamiento inicial en px (negativo entra desde arriba/izquierda). */
  offset?: number;
  /** Retardo en segundos antes de entrar. */
  delay?: number;
}

/** Desplazamiento en un eje, tipado como propiedad concreta de motion. */
function shift(axis: EnterAxis, value: number): { x: number } | { y: number } {
  return axis === "x" ? { x: value } : { y: value };
}

/** Entrada estándar: opacity + desplazamiento corto + blur → nítido. */
export function enterVariants(reduce: boolean, options: EnterOptions = {}): Variants {
  const { axis = "y", offset = enter.offset, delay = 0 } = options;
  if (reduce) {
    return {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: { ...reducedTransition, delay } },
      exit: { opacity: 0, transition: reducedTransition },
    };
  }
  return {
    hidden: { opacity: 0, ...shift(axis, offset), filter: `blur(${enter.blur}px)` },
    visible: {
      opacity: 1,
      ...shift(axis, 0),
      filter: "blur(0px)",
      transition: { duration: durationSec.slow, ease: easing.emphasized, delay },
    },
    exit: {
      opacity: 0,
      ...shift(axis, offset / 2),
      filter: `blur(${enter.blur / 2}px)`,
      transition: { duration: durationSec.fast, ease: easing.exit },
    },
  };
}

/** Limita el intervalo de stagger al rango de tokens (40–60 ms). */
export function clampStagger(gap: number): number {
  return Math.min(stagger.max, Math.max(stagger.min, gap));
}

/** Contenedor de una coreografía: escalona la entrada de sus hijos. */
export function staggerVariants(reduce: boolean, gap: number = stagger.min): Variants {
  return {
    hidden: {},
    visible: { transition: { delayChildren: reduce ? 0 : staggerDelay(clampStagger(gap)) } },
    exit: {},
  };
}

/** Superficies que aparecen sobre la página (dialog, popover): escala + blur. */
export function surfaceVariants(reduce: boolean): Variants {
  if (reduce) return enterVariants(true);
  return {
    hidden: { opacity: 0, scale: 0.96, y: enter.offset, filter: `blur(${enter.blur}px)` },
    visible: {
      opacity: 1,
      scale: 1,
      y: 0,
      filter: "blur(0px)",
      transition: { duration: durationSec.base, ease: easing.emphasized },
    },
    exit: {
      opacity: 0,
      scale: 0.98,
      filter: `blur(${enter.blur / 2}px)`,
      transition: { duration: durationSec.fast, ease: easing.exit },
    },
  };
}

/** Velo detrás de un overlay: siempre un fade (no hay nada que desplazar). */
export function scrimVariants(reduce: boolean): Variants {
  const transition = reduce
    ? reducedTransition
    : { duration: durationSec.base, ease: easing.standard };
  return {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition },
    exit: { opacity: 0, transition: reduce ? reducedTransition : { duration: durationSec.fast } },
  };
}

/** Indicadores compartidos (`layoutId`): spring firme, o salto instantáneo si se reduce. */
export function layoutTransition(reduce: boolean): Transition {
  return reduce ? { duration: 0 } : spring.snappy;
}
