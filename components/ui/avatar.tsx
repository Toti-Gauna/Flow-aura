"use client";

import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils/cn";

import { DecorativeText } from "./decorative-text";

export const avatarVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-2 font-semibold text-text-primary inset-ring inset-ring-white/12 select-none",
  {
    variants: {
      size: {
        sm: "size-8 text-caption",
        md: "size-12 text-body",
        lg: "size-20 text-title",
        xl: "size-32 text-headline",
      },
      /** Perfil activo o en foco: anillo aura con glow. */
      active: {
        true: "shadow-glow-md ring-2 ring-aura-1 ring-offset-2 ring-offset-bg",
      },
    },
    defaultVariants: { size: "md" },
  },
);

/** Iniciales para el fallback: primera letra de las dos primeras palabras. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toLocaleUpperCase("es-AR") ?? "")
    .join("");
}

export interface AvatarProps extends VariantProps<typeof avatarVariants> {
  name: string;
  src?: string;
  className?: string;
}

/** Avatar de perfil: imagen con fallback a iniciales sobre un degradado aura. */
export function Avatar({ name, src, size, active, className }: AvatarProps) {
  return (
    <AvatarPrimitive.Root className={cn(avatarVariants({ size, active }), className)}>
      {src && <AvatarPrimitive.Image src={src} alt={name} className="size-full object-cover" />}
      <AvatarPrimitive.Fallback
        delayMs={src ? 400 : undefined}
        className="flex size-full items-center justify-center bg-[linear-gradient(135deg,color-mix(in_oklab,var(--aura-1)_70%,#000),color-mix(in_oklab,var(--aura-2)_60%,#000))]"
      >
        <DecorativeText text={initials(name)} />
        <span className="sr-only">{name}</span>
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
