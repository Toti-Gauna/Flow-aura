"use client";

import { LucideProvider } from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { MotionProvider, type ReducedMotionSetting } from "@/components/motion/motion-provider";
import { probeCapability, type Capability, type DeviceTier } from "@/lib/device";

import { ToastProvider } from "./toast";
import { TooltipProvider } from "./tooltip";

/** Trazo de los íconos Lucide en todo el producto. */
export const ICON_STROKE = 1.75;

export interface UIProviderProps {
  children: ReactNode;
  /**
   * Fuerza la plataforma (Storybook, tests). Sin este prop no toca `data-device`: lo
   * escribe el script de arranque del layout y, en la pantalla de TV de Aura Flow, el tablero.
   */
  device?: DeviceTier;
  /** Fuerza la capacidad gráfica (Storybook, tests). `lite` apaga blur y efectos caros. */
  capability?: Capability;
  reducedMotion?: ReducedMotionSetting;
}

/**
 * Raíz del design system: motion, íconos, tooltips y toasts. Sin props forzados, completa
 * la detección de capacidad con el probe de GPU y tiempo de cuadro (una vez por
 * dispositivo). Con props forzados, los publica en <html> como `data-device` /
 * `data-capability`, de donde salen las variantes `tv:`, `mobile:`, `desktop:` y `lite:`.
 */
export function UIProvider({
  children,
  device,
  capability,
  reducedMotion = "user",
}: UIProviderProps) {
  const forced = device !== undefined || capability !== undefined;

  useEffect(() => {
    if (!capability) return;
    document.documentElement.dataset.capability = capability;
    document.documentElement.dataset.capabilitySettled = "true";
  }, [capability]);

  useEffect(() => {
    if (device) document.documentElement.dataset.device = device;
  }, [device]);

  // La app ya responde a clics y teclas: las pruebas e2e esperan esta marca antes de actuar.
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);

  useEffect(() => {
    if (forced) return;
    // Después de la carga y con el hilo libre: medir durante la hidratación daría lento.
    const run = () => void probeCapability();
    const idle =
      window.requestIdleCallback?.bind(window) ?? ((cb: () => void) => setTimeout(cb, 1));
    const onLoad = () => idle(run);
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, [forced]);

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
