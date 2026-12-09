"use client";

import { usePrefersReducedMotion } from "@/components/motion";
import { useCapabilityFeatures, useCapabilitySettled } from "@/lib/device";
import { sceneMode, type SceneKind, type SceneMode } from "@/lib/three/mode";
import { useHydrated } from "@/lib/utils/use-hydrated";

let webglCache: boolean | null = null;

/** ¿Se puede crear un contexto WebGL? (una vez por carga). */
export function hasWebGL(): boolean {
  if (webglCache !== null) return webglCache;
  try {
    const canvas = document.createElement("canvas");
    webglCache = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    webglCache = false;
  }
  return webglCache;
}

/**
 * 3D o 2D para una escena, según la capacidad del dispositivo, el movimiento reducido y
 * WebGL. En el servidor, al hidratar y hasta que el probe confirme la GPU es `2d`: la versión
 * 2D es el primer pintado y la 3D aparece encima cuando carga.
 */
export function useSceneMode(kind: SceneKind): SceneMode {
  const hydrated = useHydrated();
  const { webgl } = useCapabilityFeatures();
  const settled = useCapabilitySettled();
  const reducedMotion = usePrefersReducedMotion();
  if (!hydrated || !settled) return "2d";
  return sceneMode({ webgl, kind, reducedMotion, webglAvailable: hasWebGL() });
}
