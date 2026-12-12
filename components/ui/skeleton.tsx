import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

export const skeletonVariants = cva(
  [
    "relative isolate overflow-hidden bg-white/6 inset-ring inset-ring-white/6",
    // Barrido de luz teñido con el aura; en lite y con movimiento reducido queda estático.
    "after:absolute after:inset-0 after:animate-ui-shimmer after:content-['']",
    "after:bg-[linear-gradient(100deg,transparent_20%,color-mix(in_oklab,var(--aura-1)_16%,transparent)_45%,color-mix(in_oklab,var(--aura-2)_12%,transparent)_55%,transparent_80%)]",
    "motion-reduce:after:hidden lite:after:hidden",
  ],
  {
    variants: {
      shape: {
        rect: "rounded-md",
        text: "h-[1em] rounded-sm",
        circle: "aspect-square rounded-full",
        poster: "aspect-[2/3] rounded-lg",
        backdrop: "aspect-video rounded-lg",
      },
    },
    defaultVariants: { shape: "rect" },
  },
);

export interface SkeletonProps
  extends ComponentProps<"div">, VariantProps<typeof skeletonVariants> {}

/** Placeholder de carga. Decorativo: el contenedor que carga debe marcar aria-busy. */
export function Skeleton({ shape, className, ...props }: SkeletonProps) {
  return <div aria-hidden className={cn(skeletonVariants({ shape }), className)} {...props} />;
}
