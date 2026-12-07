import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Botón de Aura Flow. Pensado para dedo (≥ 48 px) y control remoto (foco con glow).
 * Cuando exista el Button del design system de Flow Aura, este pasa a ser una variante.
 */
export const buttonStyles = cva(
  [
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-6 font-semibold",
    "transition-[transform,box-shadow,background-color,opacity] duration-(--duration-fast)",
    "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40",
    "focus-visible:scale-[1.03]",
  ],
  {
    variants: {
      variant: {
        primary: "bg-aura text-bg shadow-glow-md hover:shadow-glow-lg",
        secondary: "border border-white/12 bg-surface-2 text-text-primary hover:bg-white/10",
        ghost: "text-text-secondary hover:bg-white/6 hover:text-text-primary",
        danger: "bg-danger text-text-primary hover:brightness-110",
      },
      size: {
        md: "text-body",
        lg: "min-h-14 px-8 text-lead",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonStyles>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonStyles({ variant, size }), className)} {...props} />
  );
}
