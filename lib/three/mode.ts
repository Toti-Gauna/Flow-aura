import type { CapabilityFeatures } from "@/lib/device/types";

/**
 * Qué tan central es una escena 3D: las `key` (landing, perfiles) se ven en 3D desde
 * `balanced`; las `extra` (partículas de la intro, adornos) solo donde sobra GPU.
 */
export type SceneKind = "key" | "extra";

export type SceneMode = "3d" | "2d";

export interface SceneModeInput {
  /** `webgl` de la tabla de capacidades (`CAPABILITY_FEATURES`). */
  webgl: CapabilityFeatures["webgl"];
  kind: SceneKind;
  reducedMotion: boolean;
  /** El navegador pudo crear un contexto WebGL. */
  webglAvailable: boolean;
}

/**
 * 3D o 2D para una escena. Con movimiento reducido o sin WebGL siempre 2D: las escenas 3D
 * se mueven todo el tiempo y la versión 2D tiene el mismo layout.
 */
export function sceneMode({
  webgl,
  kind,
  reducedMotion,
  webglAvailable,
}: SceneModeInput): SceneMode {
  if (reducedMotion || !webglAvailable || webgl === "none") return "2d";
  if (webgl === "all") return "3d";
  return kind === "key" ? "3d" : "2d";
}
