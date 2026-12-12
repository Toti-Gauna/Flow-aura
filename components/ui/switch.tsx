"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import { useId, type ComponentProps, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { focusGlow } from "./focus";

export interface SwitchProps extends Omit<ComponentProps<typeof SwitchPrimitive.Root>, "children"> {
  /** Texto visible a la izquierda; también es el nombre accesible. */
  label?: ReactNode;
  description?: ReactNode;
}

/** Interruptor on/off (autoplay, subtítulos, datos móviles). */
export function Switch({ label, description, id, className, ...props }: SwitchProps) {
  const autoId = useId();
  const switchId = id ?? autoId;
  const descriptionId = description ? `${switchId}-description` : undefined;

  const control = (
    <SwitchPrimitive.Root
      id={switchId}
      aria-describedby={descriptionId}
      className={cn(
        "peer relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5",
        "bg-white/14 inset-ring inset-ring-white/14 transition-[background-color,box-shadow] duration-(--duration-fast) ease-(--ease-standard)",
        "data-[state=checked]:bg-aura data-[state=checked]:shadow-glow-sm",
        "disabled:cursor-not-allowed disabled:opacity-40 tv:h-9 tv:w-16",
        focusGlow,
        !label && className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none block size-6 rounded-full bg-text-primary shadow-depth-sm",
          "transition-transform duration-(--duration-fast) ease-(--ease-emphasized)",
          "data-[state=checked]:translate-x-5 tv:size-8 tv:data-[state=checked]:translate-x-7",
        )}
      />
    </SwitchPrimitive.Root>
  );

  if (!label) return control;

  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      <div className="flex min-w-0 flex-col">
        <label htmlFor={switchId} className="cursor-pointer text-body text-text-primary">
          {label}
        </label>
        {description && (
          <span id={descriptionId} className="text-caption text-text-secondary">
            {description}
          </span>
        )}
      </div>
      {control}
    </div>
  );
}
