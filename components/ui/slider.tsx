"use client";

import * as SliderPrimitive from "@radix-ui/react-slider";
import type { ComponentProps } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils/cn";

import { focusRing } from "./focus";
import { useControllableState } from "./use-controllable-state";

export interface SliderProps extends ComponentProps<typeof SliderPrimitive.Root> {
  /** Nombre accesible de cada manija ("Volumen"). */
  label: string;
  /** Texto para lectores de pantalla a partir del valor ("40 %"). */
  formatValue?: (value: number) => string;
}

/** Deslizador (volumen, posición, brillo). Con dos valores funciona como rango. */
export function Slider({
  label,
  formatValue,
  className,
  value,
  defaultValue,
  onValueChange,
  ...props
}: SliderProps) {
  // Controlado internamente para que aria-valuetext acompañe al valor actual.
  const [values, setValues] = useControllableState(value, defaultValue ?? [0], onValueChange);
  const en = useLocale() === "en";
  return (
    <SliderPrimitive.Root
      value={values}
      onValueChange={setValues}
      className={cn(
        "relative flex h-6 w-full touch-none items-center select-none",
        "data-disabled:opacity-40 tv:h-9",
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-white/16 inset-ring inset-ring-white/8 tv:h-2">
        <SliderPrimitive.Range className="absolute h-full rounded-full bg-aura" />
      </SliderPrimitive.Track>
      {values.map((thumbValue, index) => (
        <SliderPrimitive.Thumb
          key={index}
          aria-label={
            values.length > 1
              ? `${label} ${index === 0 ? (en ? "minimum" : "mínimo") : en ? "maximum" : "máximo"}`
              : label
          }
          aria-valuetext={formatValue?.(thumbValue)}
          className={cn(
            "block size-5 cursor-grab rounded-full bg-text-primary ring-1 ring-black/20",
            "transition-[transform,box-shadow] duration-(--duration-fast) ease-(--ease-standard)",
            "hover:scale-110 active:scale-115 active:cursor-grabbing",
            "focus-visible:scale-115 tv:size-7",
            focusRing,
          )}
        />
      ))}
    </SliderPrimitive.Root>
  );
}
