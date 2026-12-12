"use client";

import * as ToggleGroup from "@radix-ui/react-toggle-group";
import { LayoutGroup, motion } from "motion/react";
import { useId, type ReactNode } from "react";

import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { layoutTransition } from "@/lib/motion/presets";
import { cn } from "@/lib/utils/cn";

import { focusGlow } from "./focus";
import { useControllableState } from "./use-controllable-state";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value?: T;
  defaultValue: T;
  onValueChange?: (value: T) => void;
  /** Nombre accesible del grupo ("Calidad de video"). */
  label: string;
  size?: "sm" | "md";
  className?: string;
}

/** Selector exclusivo compacto (calidad, idioma, vista grilla/lista). Nunca queda vacío. */
export function SegmentedControl<T extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  label,
  size = "md",
  className,
}: SegmentedControlProps<T>) {
  const [current, setCurrent] = useControllableState<T>(value, defaultValue, onValueChange);
  const reduce = usePrefersReducedMotion();
  const thumbId = `segmented-thumb-${useId()}`;
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={current}
      onValueChange={(next) => {
        // Radix permite deseleccionar; un segmented control siempre tiene una opción.
        const match = options.find((option) => option.value === next);
        if (match) setCurrent(match.value);
      }}
      className={cn("glass-subtle inline-flex items-center gap-1 rounded-full p-1", className)}
    >
      <LayoutGroup id={thumbId}>
        {options.map((option) => {
          const selected = option.value === current;
          return (
            <ToggleGroup.Item
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              className={cn(
                "relative inline-flex items-center justify-center gap-1.5 rounded-full font-semibold text-text-secondary",
                "transition-colors duration-(--duration-fast) hover:text-text-primary",
                "disabled:opacity-40 data-[state=on]:text-text-primary [&_svg]:size-[1.15em]",
                size === "sm" ? "min-h-8 px-3 text-caption" : "min-h-10 px-4 text-body",
                "tv:min-h-12 tv:px-6",
                focusGlow,
              )}
            >
              {selected && (
                <motion.span
                  aria-hidden
                  layoutId={thumbId}
                  transition={layoutTransition(reduce)}
                  className="absolute inset-0 rounded-full bg-aura shadow-glow-sm inset-shadow-[0_1px_0_rgb(255_255_255/0.45)]"
                />
              )}
              <span
                className={cn("relative inline-flex items-center gap-1.5", selected && "text-bg")}
              >
                {option.icon}
                {option.label}
              </span>
            </ToggleGroup.Item>
          );
        })}
      </LayoutGroup>
    </ToggleGroup.Root>
  );
}
