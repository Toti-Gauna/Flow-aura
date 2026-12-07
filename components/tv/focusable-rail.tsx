"use client";

import type { ReactNode } from "react";

import { useDeviceTier } from "@/lib/device";
import { cn } from "@/lib/utils/cn";

import { FocusContext, useFocusable } from "./spatial";

export interface FocusableRailProps {
  /** Identificador estable: forma las claves de foco (`rail:<id>`). */
  id: string;
  title: string;
  children: ReactNode;
  className?: string;
}

/**
 * Fila horizontal navegable. En TV es un contexto de foco de Norigin que recuerda su último
 * ítem enfocado y desplaza la fila para mantener el foco en el tercio izquierdo (sin scroll
 * libre). En desktop y mobile es una lista con scroll horizontal y snap.
 */
export function FocusableRail({ id, title, children, className }: FocusableRailProps) {
  const tv = useDeviceTier() === "tv";
  const { ref, focusKey, hasFocusedChild } = useFocusable<HTMLElement>({
    focusKey: `rail:${id}`,
    focusable: tv,
    trackChildren: true,
    saveLastFocusedChild: true,
  });
  const titleId = `rail-${id}-title`;

  return (
    <FocusContext.Provider value={focusKey}>
      <section
        ref={ref}
        aria-labelledby={titleId}
        data-focus-row
        data-has-focus={hasFocusedChild || undefined}
        className={cn("group flex flex-col gap-3 tv:gap-4", className)}
      >
        <h2
          id={titleId}
          className="px-(--rail-inset) font-display text-title text-text-primary transition-colors duration-(--duration-fast) tv:text-text-secondary tv:group-data-has-focus:text-text-primary"
        >
          {title}
        </h2>
        <ul
          data-rail-scroller
          className="flex snap-x snap-mandatory scroll-px-(--rail-inset) [scrollbar-width:none] gap-3 overflow-x-auto px-(--rail-inset) py-3 tv:-mx-8 tv:-my-4 tv:snap-none tv:gap-5 tv:overflow-x-hidden tv:px-8 tv:py-10 [&::-webkit-scrollbar]:hidden"
        >
          {children}
        </ul>
      </section>
    </FocusContext.Provider>
  );
}

/** Ítem de un rail: lo usa el scroll que sigue al foco. */
export function RailItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <li data-rail-item className={cn("shrink-0 snap-start", className)}>
      {children}
    </li>
  );
}
