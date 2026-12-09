"use client";

import type { ComponentProps } from "react";

import { useTvFocusable } from "@/components/tv";
import { cn } from "@/lib/utils/cn";

/**
 * Tarjeta informativa (una misión, un logro, un nivel del pase): en TV se puede recorrer con
 * el control para leerla y para que la pantalla acompañe; en el resto es un bloque común.
 */
export function FocusableTile({
  focusKey,
  initialFocus,
  className,
  ...props
}: ComponentProps<"div"> & { focusKey: string; initialFocus?: boolean }) {
  const { ref } = useTvFocusable<HTMLDivElement>({
    focusKey,
    initialFocus,
    onEnterPress: () => undefined,
  });
  return (
    <div
      ref={ref}
      className={cn(
        "outline-none tv:data-[focused=true]:[transform:scale(1.03)] tv:data-[focused=true]:shadow-glow-md tv:data-[focused=true]:ring-2 tv:data-[focused=true]:ring-aura-1",
        "transition-[transform,box-shadow] duration-(--duration-fast) ease-(--ease-standard)",
        className,
      )}
      {...props}
    />
  );
}
