import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

export const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1.5 rounded-sm font-semibold whitespace-nowrap uppercase select-none",
  {
    variants: {
      variant: {
        /** Formato técnico: 4K, HDR, Dolby Vision, Dolby Atmos, 5.1. */
        quality: "border border-white/35 tracking-wider text-text-primary/90",
        /** Estreno o temporada nueva. */
        new: "bg-aura tracking-wide text-bg",
        /** Transmisión en curso: lleva un punto pulsante. Rojo oscurecido para contraste AA. */
        live: "bg-[color-mix(in_oklab,var(--color-live)_78%,black)] tracking-wide text-text-primary",
        neutral: "bg-white/10 tracking-wide text-text-secondary",
      },
      size: {
        sm: "h-5 px-1.5 text-[0.625rem]",
        md: "h-6 px-2 text-[0.6875rem]",
      },
    },
    defaultVariants: { variant: "neutral", size: "md" },
  },
);

export interface BadgeProps extends ComponentProps<"span">, VariantProps<typeof badgeVariants> {}

/** Etiqueta corta sobre pósters y fichas. `live` agrega el punto pulsante. */
export function Badge({ variant, size, className, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {variant === "live" && <LiveDot />}
      {children}
    </span>
  );
}

/** Punto de "en vivo" con halo que se expande. Sin movimiento, el halo queda quieto. */
export function LiveDot({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("relative inline-flex size-1.5", className)}>
      <span className="absolute inset-0 animate-ui-live-pulse rounded-full bg-current motion-reduce:animate-none" />
      <span className="relative size-full rounded-full bg-current" />
    </span>
  );
}
