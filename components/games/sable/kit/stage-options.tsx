"use client";

import { useEffect } from "react";

import { useMotionGame } from "@/components/games/motion/motion-stage";
import { cn } from "@/lib/utils/cn";

export interface StageOption<T extends string> {
  id: T;
  label: string;
}

/**
 * Selector de modo de un juego (clásico/arcade, el tema de Ritmo), arriba al centro mientras
 * se ven los carteles de inicio y de final. `MotionStage` no tiene un lugar para opciones:
 * esto va dentro de `children` con `z-10`, por encima de sus carteles. También se elige con
 * las teclas 1, 2, 3…
 */
export function StageOptions<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly StageOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { phase } = useMotionGame();
  const visible = phase === "intro" || phase === "over";

  useEffect(() => {
    if (!visible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const option = options[Number(event.key) - 1];
      if (option) onChange(option.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, options, onChange]);

  if (!visible) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[max(1.25rem,env(safe-area-inset-top),var(--safe-y))] z-10 flex justify-center px-4">
      <div
        role="radiogroup"
        aria-label={label}
        className="pointer-events-auto flex max-w-full items-center gap-1 rounded-full bg-black/45 p-1 ring-1 ring-white/15 backdrop-blur-md"
      >
        <span className="hidden pr-1 pl-4 text-[0.6875rem] font-semibold tracking-[0.22em] text-white/60 uppercase sm:block">
          {label}
        </span>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={option.id === value}
            data-option={option.id}
            onClick={() => onChange(option.id)}
            className={cn(
              "min-h-11 rounded-full px-5 text-caption font-semibold whitespace-nowrap tv:min-h-14 tv:px-7 tv:text-body",
              "transition-[background-color,color] duration-(--duration-fast) ease-(--ease-standard)",
              option.id === value
                ? "bg-white text-black"
                : "text-white/75 hover:bg-white/12 hover:text-white",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
