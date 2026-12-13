"use client";

import { hasWebGL } from "@/components/three/use-scene-mode";
import { useCapabilityFeatures, useCapabilitySettled } from "@/lib/device";
import { useHydrated } from "@/lib/utils/use-hydrated";

export type GameSceneMode = "3d" | "2d" | "wait";

/**
 * ¿Se puede jugar en 3D en este dispositivo? `"wait"` mientras se mide la GPU, `"2d"` si no
 * hay WebGL o la capacidad es `lite` (el juego muestra `MotionSceneNotice`). A diferencia de
 * las escenas decorativas (`useSceneMode`), el movimiento reducido NO apaga el juego: baja
 * los efectos de cámara (`game.reducedMotion`). No importa three.js: se puede usar antes de
 * bajar la escena.
 */
export function useGameScene(): GameSceneMode {
  const hydrated = useHydrated();
  const settled = useCapabilitySettled();
  const { webgl } = useCapabilityFeatures();
  if (!hydrated || !settled) return "wait";
  return webgl !== "none" && hasWebGL() ? "3d" : "2d";
}
