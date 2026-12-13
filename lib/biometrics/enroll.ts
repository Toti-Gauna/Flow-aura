import { descriptorSpread, type Descriptor } from "./descriptor";

/**
 * Registro de la cara: tres capturas (de frente, apenas hacia la izquierda y apenas hacia la
 * derecha) para que después coincida aunque la persona no mire perfecto a la cámara.
 */

export type EnrollStep = "front" | "left" | "right";

export const ENROLL_STEPS: readonly EnrollStep[] = ["front", "left", "right"];

/** Cuadros seguidos buenos (quietos, con la pose pedida) antes de capturar. */
export const ENROLL_STEADY_FRAMES = 3;

/**
 * Giro (ver `estimateYaw`) que pide cada paso. "Apenas": bastante menos que el giro de la
 * prueba de vida, así el descriptor sigue siendo bueno.
 */
export const ENROLL_YAW: Readonly<Record<EnrollStep, readonly [min: number, max: number]>> = {
  front: [-0.09, 0.09],
  left: [0.11, 0.3],
  right: [-0.3, -0.11],
};

export function poseMatchesStep(step: EnrollStep, yaw: number): boolean {
  const [min, max] = ENROLL_YAW[step];
  return yaw >= min && yaw <= max;
}

/**
 * Las capturas del registro tienen que parecerse entre sí: si dos quedan a más de esto, no
 * son de la misma persona (o salieron movidas) y hay que repetir.
 */
export const ENROLL_MAX_SPREAD = 0.55;

export function enrollmentIsConsistent(
  descriptors: readonly Descriptor[],
  maxSpread = ENROLL_MAX_SPREAD,
): boolean {
  return descriptors.length > 0 && descriptorSpread(descriptors) <= maxSpread;
}
