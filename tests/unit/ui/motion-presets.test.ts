import { describe, expect, it } from "vitest";

import {
  clampStagger,
  enterVariants,
  layoutTransition,
  reducedTransition,
  scrimVariants,
  staggerVariants,
  surfaceVariants,
} from "@/lib/motion/presets";
import { durationSec, enter, spring, stagger } from "@/lib/motion/tokens";

describe("presets de motion", () => {
  it("la entrada estándar parte con offset corto y blur, y termina nítida", () => {
    const variants = enterVariants(false);
    expect(variants.hidden).toMatchObject({
      opacity: 0,
      y: enter.offset,
      filter: `blur(${enter.blur}px)`,
    });
    expect(variants.visible).toMatchObject({ opacity: 1, y: 0, filter: "blur(0px)" });
  });

  it("respeta eje, offset y retardo", () => {
    const variants = enterVariants(false, { axis: "x", offset: -12, delay: 0.2 });
    expect(variants.hidden).toMatchObject({ x: -12 });
    expect(variants.hidden).not.toHaveProperty("y");
    expect(variants.visible).toMatchObject({ x: 0, transition: { delay: 0.2 } });
  });

  it("con movimiento reducido todo es un fade de 120 ms sin desplazamiento ni blur", () => {
    for (const variants of [enterVariants(true), surfaceVariants(true), scrimVariants(true)]) {
      expect(variants.hidden).toEqual({ opacity: 0 });
      expect(variants.visible).toMatchObject({ opacity: 1, transition: reducedTransition });
    }
    expect(reducedTransition.duration).toBe(durationSec.reduced);
    expect(durationSec.reduced).toBe(0.12);
  });

  it("el stagger queda entre 40 y 60 ms", () => {
    expect(clampStagger(0.01)).toBe(stagger.min);
    expect(clampStagger(0.05)).toBe(0.05);
    expect(clampStagger(0.2)).toBe(stagger.max);
  });

  it("sin movimiento no hay stagger", () => {
    expect(staggerVariants(true).visible).toEqual({ transition: { delayChildren: 0 } });
    const full = staggerVariants(false, 0.05).visible as { transition: { delayChildren: unknown } };
    expect(typeof full.transition.delayChildren).toBe("function");
  });

  it("los indicadores layoutId usan spring firme o saltan si se reduce", () => {
    expect(layoutTransition(false)).toBe(spring.snappy);
    expect(layoutTransition(true)).toEqual({ duration: 0 });
  });
});
