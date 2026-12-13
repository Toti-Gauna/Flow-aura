/**
 * Lo que el dibujo agrega cuadro a cuadro por encima del plan: un suavizado corto (para que
 * un cambio de subtítulo o un salto en el video no teletransporte las manos) y el gesto de
 * estar vivo (respirar, parpadear), que se apaga con movimiento reducido.
 */
import { mixPose } from "./pose";
import type { BodyPose } from "./types";

/** Constante de tiempo del suavizado, en segundos. */
const SMOOTHING = 0.04;

/** Acerca `current` a `target` según el tiempo que pasó desde el cuadro anterior. */
export function smoothPose(current: BodyPose, target: BodyPose, dt: number): BodyPose {
  if (current === target) return target;
  const alpha = 1 - Math.exp(-Math.max(0, dt) / SMOOTHING);
  return alpha >= 0.999 ? target : mixPose(current, target, alpha);
}

export interface IdleMotion {
  /** Subida y bajada del cuerpo al respirar, en unidades del muñeco. */
  readonly bob: number;
  /** 0 = ojos abiertos, 1 = cerrados. */
  readonly blink: number;
  /** Balanceo leve de la cabeza, en radianes. */
  readonly sway: number;
}

export const STILL: IdleMotion = { bob: 0, blink: 0, sway: 0 };

/** Respiración y parpadeo en el instante `time` (segundos). Determinista. */
export function idleMotion(time: number): IdleMotion {
  const cycle = time % 4.2;
  const blink = cycle > 4.02 ? Math.sin(((cycle - 4.02) / 0.18) * Math.PI) : 0;
  return {
    bob: Math.sin(time * 1.6) * 0.006,
    blink,
    sway: Math.sin(time * 0.7) * 0.02,
  };
}
