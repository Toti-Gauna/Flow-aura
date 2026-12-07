import type { Capability, DeviceTier } from "./types";

/**
 * Detección de plataforma y capacidad, en funciones puras. Las tres funciones de este
 * archivo se serializan en el script de arranque (`boot.ts`), que corre en <head> antes del
 * primer pintado: por eso no usan nada fuera de su propio cuerpo (ni constantes del módulo,
 * ni imports) y se escriben con sintaxis que cualquier navegador de TV moderno ejecuta.
 */

export interface PlatformSignals {
  userAgent: string;
  /** `(pointer: coarse)`: el puntero principal es un dedo. */
  coarsePointer?: boolean;
  /** `(hover: hover)`: el puntero principal puede hacer hover. */
  canHover?: boolean;
  maxTouchPoints?: number;
}

export function detectPlatform(signals: PlatformSignals): DeviceTier {
  const ua = signals.userAgent.toLowerCase();
  const tv =
    /smart-?tv|smarttv|tizen|web0s|webos|netcast|hbbtv|crkey|google ?tv|android tv|bravia|philipstv|vidaa|roku|viera|aquos|tv safari|; tv[;)]|\baft[a-z0-9]{1,4} build/;
  if (tv.test(ua)) return "tv";
  if (/iphone|ipod|ipad|android|mobi|windows phone|kindle|silk/.test(ua)) return "mobile";
  // iPadOS se presenta como Mac de escritorio; lo delata el multitouch.
  if (ua.indexOf("macintosh") !== -1 && (signals.maxTouchPoints || 0) > 1) return "mobile";
  if (signals.coarsePointer && !signals.canHover) return "mobile";
  return "desktop";
}

export interface CapabilitySignals {
  platform: DeviceTier;
  /** `navigator.hardwareConcurrency`. */
  cores?: number;
  /** `navigator.deviceMemory` (GB, solo Chromium; tope 8). */
  memoryGb?: number;
  saveData?: boolean;
  reducedMotion?: boolean;
  /** Renderer de WebGL; `null` si no hay WebGL, `undefined` si no se midió. */
  gpu?: string | null;
  /** Mediana del tiempo de cuadro del micro-benchmark, en ms. */
  frameTimeMs?: number;
}

/**
 * Cada señal pone un techo; gana el más bajo. Sin datos se confía en la plataforma:
 * desktop ultra, mobile high, TV balanced (high si tiene 8 núcleos y 4 GB).
 */
export function rateCapability(signals: CapabilitySignals): Capability {
  const order: Capability[] = ["lite", "balanced", "high", "ultra"];
  const cores = signals.cores || 0;
  const memory = signals.memoryGb || 0;
  let level =
    signals.platform === "desktop"
      ? 3
      : signals.platform === "mobile"
        ? 2
        : cores >= 8 && memory >= 4
          ? 2
          : 1;
  const cap = (max: number) => {
    if (max < level) level = max;
  };

  if (cores) cap(cores <= 2 ? 0 : cores <= 4 ? 1 : cores < 8 ? 2 : 3);
  if (memory) cap(memory <= 1 ? 0 : memory <= 2 ? 1 : memory <= 4 ? 2 : 3);
  if (signals.saveData) cap(1);
  if (signals.reducedMotion) cap(2);

  if (signals.gpu === null) cap(0);
  else if (signals.gpu) {
    const gpu = signals.gpu.toLowerCase();
    if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(gpu)) cap(0);
    else if (/mali-(t|4)|adreno \(tm\) [2-4]\d\d|powervr sgx|videocore|vivante/.test(gpu)) {
      cap(1);
    }
  }

  const frame = signals.frameTimeMs || 0;
  if (frame > 40) cap(0);
  else if (frame > 22) cap(1);

  return order[level] || "lite";
}
