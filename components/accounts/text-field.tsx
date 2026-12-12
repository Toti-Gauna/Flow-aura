"use client";

import { useId, type ComponentProps } from "react";

import { useTvFocusable } from "@/components/tv";
import { cn } from "@/lib/utils/cn";

export interface TextFieldProps extends Omit<ComponentProps<"input">, "id"> {
  label: string;
  error?: string;
  hint?: string;
  focusKey?: string;
  initialFocus?: boolean;
}

/**
 * Campo de texto con etiqueta y error accesibles. En TV se llega con las flechas (arriba y
 * abajo cambian de campo; izquierda y derecha mueven el cursor) y OK abre el teclado del
 * televisor.
 */
export function TextField({
  label,
  error,
  hint,
  focusKey,
  initialFocus,
  className,
  ...props
}: TextFieldProps) {
  const id = useId();
  const { ref } = useTvFocusable<HTMLInputElement>({
    focusKey,
    initialFocus,
    remember: false,
    onEnterPress: () => ref.current?.focus(),
    onArrowPress: (direction) => direction === "up" || direction === "down",
  });
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-caption font-semibold text-text-secondary">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(
          "h-12 rounded-full border border-white/14 bg-black/25 px-5 text-body text-text-primary inset-shadow-[0_1px_2px_rgb(0_0_0/0.4)] tv:h-14 tv:text-lead",
          "transition-[border-color,background-color,box-shadow] duration-(--duration-fast) placeholder:text-text-secondary/60",
          "hover:border-white/24 focus:border-aura-1 focus:bg-black/35 focus:outline-none focus-visible:shadow-glow-sm",
          "data-[focused=true]:border-aura-1 data-[focused=true]:shadow-glow-md",
          "aria-invalid:border-danger",
        )}
        {...props}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-caption text-text-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-caption text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
