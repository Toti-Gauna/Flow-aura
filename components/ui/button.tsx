import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

import { focusRing } from "./focus";

/**
 * Base común de los controles pulsables: transición de tokens, press, disabled y el
 * foco (contorno del aura de :focus-visible en globals.css, sin sombras; en TV además
 * crece para leerse a distancia). La curva es un resorte suave: hover, foco y press
 * animan solo `transform`, color y opacidad.
 */
export const pressable = [
  "relative inline-flex shrink-0 select-none items-center justify-center gap-2 font-semibold whitespace-nowrap",
  "transition-[transform,box-shadow,background-color,color,opacity,filter]",
  "duration-(--duration-fast) ease-(--ease-spring)",
  "active:scale-[0.96] active:duration-(--duration-instant) disabled:pointer-events-none disabled:opacity-40",
  "focus-visible:scale-[1.03] tv:focus-visible:scale-[1.06]",
  focusRing,
  "[&_svg]:pointer-events-none [&_svg]:size-[1.2em] [&_svg]:shrink-0",
];

/** Superficies de cada variante, compartidas por Button e IconButton. */
export const surfaceVariant = {
  // Aura con un filo de luz arriba y un anillo interior claro: el CTA se re-tiñe con el
  // título en foco. Sin glow: el hover sube la luminancia.
  primary:
    "bg-aura text-bg inset-shadow-[0_1px_0_rgb(255_255_255/0.5)] inset-ring inset-ring-white/20 hover:brightness-110",
  secondary: "glass-subtle text-text-primary hover:bg-white/14",
  ghost: "text-text-secondary hover:bg-white/6 hover:text-text-primary",
  // El rojo puro no llega a 4.5:1 con texto claro: se oscurece un 20% en oklab.
  danger:
    "bg-[color-mix(in_oklab,var(--color-danger)_80%,black)] text-text-primary inset-shadow-[0_1px_0_rgb(255_255_255/0.22)] hover:brightness-110",
} as const;

export const buttonVariants = cva(pressable, {
  variants: {
    variant: surfaceVariant,
    size: {
      sm: "min-h-9 rounded-full px-4 text-caption",
      md: "min-h-12 rounded-full px-6 text-body",
      lg: "min-h-14 rounded-full px-8 text-lead",
    },
    block: { true: "w-full" },
  },
  defaultVariants: { variant: "primary", size: "md" },
});

export type ButtonVariant = keyof typeof surfaceVariant;

export interface ButtonProps extends ComponentProps<"button">, VariantProps<typeof buttonVariants> {
  /** Renderiza el hijo (p. ej. un <Link>) con los estilos del botón. */
  asChild?: boolean;
  /** Muestra un spinner, marca aria-busy y bloquea el click. */
  loading?: boolean;
}

/** Botón del design system (píldora): primary (aura), secondary (vidrio), ghost y danger. */
export function Button({
  className,
  variant,
  size,
  block,
  asChild = false,
  loading = false,
  disabled,
  type,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size, block }), className);
  if (asChild) {
    return (
      <Slot className={classes} {...props}>
        {children}
      </Slot>
    );
  }
  return (
    <button
      type={type ?? "button"}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <LoaderCircle aria-hidden className="animate-spin" />}
      {children}
    </button>
  );
}
