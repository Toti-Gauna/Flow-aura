import { useSyncExternalStore } from "react";

import { bootDevice, DEVICE_STORAGE } from "./boot";
import { detectPlatform, rateCapability } from "./detect";
import {
  CAPABILITY_FEATURES,
  degradeTier,
  isCapability,
  isDeviceTier,
  type Capability,
  type CapabilityFeatures,
  type DeviceTier,
} from "./types";

/**
 * La fuente de verdad son los atributos `data-device` y `data-capability` de <html>: los
 * escribe el script de arranque, el probe, el regulador de cuadros, los overrides y, en
 * Storybook, <UIProvider>. Los hooks los leen y se suscriben a sus cambios.
 */

/** Lo que asume el servidor (y la hidratación) antes de conocer el dispositivo. */
export const SERVER_DEVICE: DeviceTier = "desktop";
export const SERVER_CAPABILITY: Capability = "high";

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-device", "data-capability", "data-capability-settled"],
  });
  return () => observer.disconnect();
}

export function readDevice(): DeviceTier {
  const value = document.documentElement.dataset.device;
  return isDeviceTier(value) ? value : SERVER_DEVICE;
}

export function readCapability(): Capability {
  const value = document.documentElement.dataset.capability;
  return isCapability(value) ? value : SERVER_CAPABILITY;
}

/** Plataforma actual: "tv" | "mobile" | "desktop". */
export function useDeviceTier(): DeviceTier {
  return useSyncExternalStore(subscribe, readDevice, () => SERVER_DEVICE);
}

/** Capacidad gráfica actual: "ultra" | "high" | "balanced" | "lite". */
export function useCapability(): Capability {
  return useSyncExternalStore(subscribe, readCapability, () => SERVER_CAPABILITY);
}

/**
 * ¿La capacidad ya es la medida (probe de GPU hecho o tier forzado)? Antes del primer probe
 * es una estimación por núcleos y memoria: una GPU por software podría arrancar una escena
 * 3D y caer a `lite` medio segundo después.
 */
export function readCapabilitySettled(): boolean {
  return document.documentElement.dataset.capabilitySettled === "true";
}

export function useCapabilitySettled(): boolean {
  return useSyncExternalStore(subscribe, readCapabilitySettled, () => false);
}

/** Qué efectos permite la capacidad actual (3D, postprocesado, vidrio, trailers, partículas). */
export function useCapabilityFeatures(): CapabilityFeatures {
  return CAPABILITY_FEATURES[useCapability()];
}

/** Escalones que bajó el regulador de cuadros en esta pestaña. */
let downgrades = 0;

export function isCapabilityForced(): boolean {
  return document.documentElement.dataset.capabilityForced === "true";
}

/**
 * Recalcula la capacidad (con el probe guardado y los overrides) y le aplica las bajadas
 * del regulador. Solo toca `data-capability`: la plataforma no cambia en caliente salvo que
 * la fuerce el usuario.
 */
export function refreshCapability(): Capability {
  const root = document.documentElement;
  const device = root.dataset.device;
  const result = bootDevice(window, detectPlatform, rateCapability, DEVICE_STORAGE);
  // bootDevice reescribe la plataforma: se respeta la que ya estaba (p. ej. la pizarra de
  // Aura Flow, que se declara TV mientras está abierta).
  if (device !== undefined) root.dataset.device = device;
  const capability = result.capabilityForced
    ? result.capability
    : degradeTier(result.capability, downgrades);
  root.dataset.capability = capability;
  return capability;
}

/** Baja un escalón (lo pide el regulador de cuadros). Devuelve false si ya no hay margen. */
export function downgradeCapability(): boolean {
  if (isCapabilityForced() || readCapability() === "lite") return false;
  downgrades++;
  document.documentElement.dataset.capability = degradeTier(readCapability());
  return true;
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Sin almacenamiento (modo privado estricto): el override dura hasta recargar.
  }
}

/** Fuerza la plataforma (null vuelve a la detección automática). */
export function setDeviceOverride(device: DeviceTier | null): void {
  writeStorage(DEVICE_STORAGE.device, device);
  const result = bootDevice(window, detectPlatform, rateCapability, DEVICE_STORAGE);
  document.documentElement.dataset.device = device ?? result.device;
}

/** Fuerza la capacidad desde Ajustes (null vuelve a la detección automática). */
export function setCapabilityOverride(capability: Capability | null): void {
  writeStorage(DEVICE_STORAGE.capability, capability);
  if (capability === null) downgrades = 0;
  refreshCapability();
}

export function getOverrides(): { device: DeviceTier | null; capability: Capability | null } {
  let device: string | null = null;
  let capability: string | null = null;
  try {
    device = localStorage.getItem(DEVICE_STORAGE.device);
    capability = localStorage.getItem(DEVICE_STORAGE.capability);
  } catch {
    // Sin almacenamiento: no hay overrides guardados.
  }
  return {
    device: isDeviceTier(device) ? device : null,
    capability: isCapability(capability) ? capability : null,
  };
}

/** Solo tests: vuelve el contador de bajadas a cero. */
export function resetDowngradesForTests(): void {
  downgrades = 0;
}
