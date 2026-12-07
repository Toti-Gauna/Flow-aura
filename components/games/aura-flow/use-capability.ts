"use client";

import { useSyncExternalStore } from "react";

import { useCapability, type Capability } from "@/lib/device";

/**
 * Tier gráfico de las pantallas de Aura Flow: el del dispositivo, o el que pida la URL con
 * `?tier=lite|balanced|high|ultra` (para comparar tiers y sacar capturas de cada uno).
 */

const TIERS: readonly Capability[] = ["lite", "balanced", "high", "ultra"];

const noopSubscribe = () => () => {};

function tierFromUrl(): Capability | null {
  const value = new URLSearchParams(window.location.search).get("tier");
  return TIERS.find((tier) => tier === value) ?? null;
}

export function useBoardCapability(): Capability {
  const device = useCapability();
  const forced = useSyncExternalStore(noopSubscribe, tierFromUrl, () => null);
  return forced ?? device;
}
