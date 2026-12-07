import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

import { pressable, surfaceVariant } from "./button";

export const iconButtonVariants = cva([...pressable, "rounded-full p-0"], {
  variants: {
    variant: surfaceVariant,
    size: {
      sm: "size-9 [&_svg]:size-4",
      md: "size-12 [&_svg]:size-5",
      lg: "size-14 [&_svg]:size-6",
    },
  },
  defaultVariants: { variant: "secondary", size: "md" },
});

export interface IconButtonProps
  extends Omit<ComponentProps<"button">, "aria-label">, VariantProps<typeof iconButtonVariants> {
  /** Nombre accesible obligatorio: el botón solo muestra un ícono. */
  label: string;
  asChild?: boolean;
}

/** Botón circular de solo ícono. Combinalo con <Tooltip> para mostrar `label`. */
export function IconButton({
  label,
  variant,
  size,
  asChild = false,
  className,
  type,
  ...props
}: IconButtonProps) {
  const classes = cn(iconButtonVariants({ variant, size }), className);
  if (asChild) return <Slot aria-label={label} className={classes} {...props} />;
  return <button type={type ?? "button"} aria-label={label} className={classes} {...props} />;
}
