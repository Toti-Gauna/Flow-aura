"use client";

import { LucideProvider } from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { MotionProvider, type ReducedMotionSetting } from "@/components/motion/motion-provider";
import { useCapability, type Capability, type DeviceTier } from "@/lib/device";

import { ToastProvider } from "./toast";
import { TooltipProvider } from "./tooltip";

/** Trazo de los íconos Lucide en todo el producto. */
export const ICON_STROKE = 1.75;

export interface UIProviderProps {
  children: ReactNode;
  /**
   * Fuerza la plataforma (Storybook, tests). Sin este prop no toca `data-device`: lo
   * escribe el layout y, en la pantalla de TV de Aura Flow, el propio tablero.
   */
  device?: DeviceTier;
  /** Fuerza la capacidad gráfica. `lite` apaga blur y efectos caros. */
  capability?: Capability;
  reducedMotion?: ReducedMotionSetting;
}

/**
 * Raíz del design system: motion, íconos, tooltips y toasts. Publica la capacidad (y la
 * plataforma, si se fuerza) como `data-capability` / `data-device` en <html>, de donde
 * salen las variantes `lite:` y `tv:` de Tailwind.
 */
export function UIProvider({
  children,
  device,
  capability,
  reducedMotion = "user",
}: UIProviderProps) {
  const detectedCapability = useCapability();
  const activeCapability = capability ?? detectedCapability;

  useEffect(() => {
    document.documentElement.dataset.capability = activeCapability;
  }, [activeCapability]);

  useEffect(() => {
    if (device) document.documentElement.dataset.device = device;
  }, [device]);

  return (
    <MotionProvider reducedMotion={reducedMotion}>
      <LucideProvider strokeWidth={ICON_STROKE}>
        <TooltipProvider delayDuration={300} skipDelayDuration={200}>
          <ToastProvider>{children}</ToastProvider>
        </TooltipProvider>
      </LucideProvider>
    </MotionProvider>
  );
}
