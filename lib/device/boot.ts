import { detectPlatform, rateCapability } from "./detect";
import type { Capability, DeviceTier } from "./types";

/** Claves de localStorage. */
export const DEVICE_STORAGE = {
  /** Plataforma forzada (`?device=tv`, o desde Ajustes). `?device=auto` la borra. */
  device: "flow-aura:device",
  /** Capacidad forzada desde Ajustes. `?tier=` la fuerza solo para esa carga. */
  capability: "flow-aura:capability",
  /** Resultado del probe de GPU y benchmark, por user agent. */
  probe: "flow-aura:capability-probe",
} as const;

export type DeviceStorageKeys = typeof DEVICE_STORAGE;

export interface CapabilityProbe {
  ua: string;
  gpu: string | null;
  frameTimeMs: number;
}

export interface BootResult {
  device: DeviceTier;
  capability: Capability;
  deviceForced: boolean;
  capabilityForced: boolean;
}

type NavigatorWithHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

/**
 * Decide plataforma y capacidad y las publica como `data-device` / `data-capability` en
 * <html> (de ahí salen las variantes `tv:`, `mobile:`, `desktop:` y `lite:`). También se
 * serializa en el script de arranque: recibe sus dependencias por parámetro y no toca nada
 * fuera de su cuerpo.
 */
export function bootDevice(
  win: Window,
  detect: typeof detectPlatform,
  rate: typeof rateCapability,
  keys: DeviceStorageKeys,
): BootResult {
  const root = win.document.documentElement;
  const nav = win.navigator as NavigatorWithHints;
  const params = new URLSearchParams(win.location.search);
  const devices: DeviceTier[] = ["tv", "mobile", "desktop"];
  const tiers: Capability[] = ["lite", "balanced", "high", "ultra"];
  const storage = (() => {
    try {
      return win.localStorage;
    } catch {
      return null;
    }
  })();
  const read = (key: string) => (storage ? storage.getItem(key) : null);
  const media = (query: string) => Boolean(win.matchMedia && win.matchMedia(query).matches);

  const deviceParam = params.get("device");
  if (storage && deviceParam === "auto") storage.removeItem(keys.device);
  else if (storage && devices.indexOf(deviceParam as DeviceTier) !== -1) {
    storage.setItem(keys.device, deviceParam as string);
  }
  const storedDevice = read(keys.device) as DeviceTier | null;
  const forcedDevice = devices.indexOf(storedDevice as DeviceTier) !== -1 ? storedDevice : null;
  const device =
    forcedDevice ||
    detect({
      userAgent: nav.userAgent,
      coarsePointer: media("(pointer: coarse)"),
      canHover: media("(hover: hover)"),
      maxTouchPoints: nav.maxTouchPoints,
    });

  const tierParam = params.get("tier") as Capability | null;
  const storedTier = read(keys.capability) as Capability | null;
  const forcedTier =
    tiers.indexOf(tierParam as Capability) !== -1
      ? tierParam
      : tiers.indexOf(storedTier as Capability) !== -1
        ? storedTier
        : null;

  let probe: CapabilityProbe | null = null;
  try {
    probe = JSON.parse(read(keys.probe) || "null") as CapabilityProbe | null;
  } catch {
    probe = null;
  }
  if (probe && probe.ua !== nav.userAgent) probe = null;

  const capability =
    forcedTier ||
    rate({
      platform: device,
      cores: nav.hardwareConcurrency,
      memoryGb: nav.deviceMemory,
      saveData: Boolean(nav.connection && nav.connection.saveData),
      reducedMotion: media("(prefers-reduced-motion: reduce)"),
      gpu: probe ? probe.gpu : undefined,
      frameTimeMs: probe ? probe.frameTimeMs : undefined,
    });

  root.dataset.device = device;
  root.dataset.capability = capability;
  if (forcedTier) root.dataset.capabilityForced = "true";
  else delete root.dataset.capabilityForced;
  // Sin probe guardado la capacidad es una estimación: las escenas 3D esperan al probe.
  if (forcedTier || probe) root.dataset.capabilitySettled = "true";
  else delete root.dataset.capabilitySettled;
  return {
    device,
    capability,
    deviceForced: forcedDevice !== null,
    capabilityForced: forcedTier !== null,
  };
}

/**
 * Script inline para <head>: corre antes del primer pintado, así el layout de cada
 * plataforma sale bien desde el primer cuadro (sin saltos) y funciona también en el sitio
 * estático. Si algo falla, quedan los valores por defecto del HTML.
 */
export function deviceBootScript(): string {
  return `try{(${bootDevice.toString()})(window,${detectPlatform.toString()},${rateCapability.toString()},${JSON.stringify(DEVICE_STORAGE)})}catch(e){}`;
}
