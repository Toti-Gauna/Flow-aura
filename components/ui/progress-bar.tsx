import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

export const progressTrackVariants = cva(
  "relative w-full overflow-hidden rounded-full bg-white/12",
  {
    variants: {
      size: {
        /** "Seguir viendo" sobre una tarjeta. */
        thin: "h-1",
        md: "h-2",
        lg: "h-3",
      },
    },
    defaultVariants: { size: "md" },
  },
);

export interface ProgressBarProps
  extends Omit<ComponentProps<"div">, "role">, VariantProps<typeof progressTrackVariants> {
  /** 0–100. Sin valor la barra es indeterminada. */
  value?: number;
  /** Nombre accesible (p. ej. "Progreso del episodio"). */
  label: string;
  /** Texto para lectores de pantalla (p. ej. "Quedan 12 minutos"). */
  valueText?: string;
}

/** Limita el progreso al rango 0–100. */
export function clampProgress(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/** Barra de progreso con relleno aura. */
export function ProgressBar({
  value,
  label,
  valueText,
  size,
  className,
  ...props
}: ProgressBarProps) {
  const indeterminate = value === undefined;
  const pct = indeterminate ? 0 : clampProgress(value);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : Math.round(pct)}
      aria-valuetext={valueText}
      className={cn(progressTrackVariants({ size }), className)}
      {...props}
    >
      <div
        className={cn(
          "absolute inset-y-0 left-0 w-full origin-left rounded-full bg-aura",
          indeterminate
            ? "animate-ui-indeterminate"
            : "transition-transform duration-(--duration-slow) ease-(--ease-standard)",
        )}
        style={indeterminate ? undefined : { transform: `scaleX(${pct / 100})` }}
      />
    </div>
  );
}
