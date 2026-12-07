"use client";

import { useCapability, useFpsGovernor, type Capability } from "@/lib/device";

/**
 * Tier gráfico de las pantallas de Aura Flow: la capacidad global de la app. `?tier=` la
 * fuerza para esa carga (comparar tiers, capturas) y apaga el regulador. Mientras haya un
 * lienzo o una celebración en pantalla, el regulador de cuadros global la baja un escalón
 * cada vez que se sostienen menos de 45 fps durante 2 s.
 */
export function useBoardCapability(): Capability {
  const capability = useCapability();
  useFpsGovernor(capability !== "lite");
  return capability;
}
