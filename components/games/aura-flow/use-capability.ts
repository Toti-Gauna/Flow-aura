"use client";

import { useEffect, useSyncExternalStore } from "react";

import { useCapability, type Capability } from "@/lib/device";
import { FpsGovernor } from "@/lib/games/aura-flow/fps-governor";

/**
 * Tier gráfico de las pantallas de Aura Flow: el del dispositivo, o el que pida la URL con
 * `?tier=lite|balanced|high|ultra` (para comparar tiers y sacar capturas de cada uno).
 * Mientras se juega, el regulador de cuadros lo baja un escalón cada vez que la pantalla
 * sostiene menos de 45 fps durante 2 s (nunca lo vuelve a subir en la misma visita).
 */

const TIERS: readonly Capability[] = ["lite", "balanced", "high", "ultra"];

const noopSubscribe = () => () => {};

function tierFromUrl(): Capability | null {
  const value = new URLSearchParams(window.location.search).get("tier");
  return TIERS.find((tier) => tier === value) ?? null;
}

/** Baja `steps` escalones desde `tier`, sin pasar de lite. */
export function degradeTier(tier: Capability, steps: number): Capability {
  return TIERS[Math.max(0, TIERS.indexOf(tier) - steps)]!;
}

// Escalones bajados en esta pestaña: compartidos por todos los lienzos y la celebración.
let downgrades = 0;
const listeners = new Set<() => void>();
let monitors = 0;
let frameId: number | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function startMonitor(): () => void {
  monitors++;
  if (monitors === 1) {
    const governor = new FpsGovernor();
    const loop = (time: number) => {
      if (governor.frame(time) && downgrades < TIERS.length - 1) {
        downgrades++;
        for (const listener of [...listeners]) listener();
      }
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);
  }
  return () => {
    monitors--;
    if (monitors === 0 && frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  };
}

export function useBoardCapability(): Capability {
  const device = useCapability();
  const forced = useSyncExternalStore(noopSubscribe, tierFromUrl, () => null);
  const steps = useSyncExternalStore(
    subscribe,
    () => downgrades,
    () => 0,
  );
  const governed = forced === null && device !== "lite";
  useEffect(() => (governed ? startMonitor() : undefined), [governed]);
  return forced ?? degradeTier(device, steps);
}
