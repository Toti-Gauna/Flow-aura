/**
 * Lo que el dibujo agrega cuadro a cuadro por encima del plan: un seguimiento con resorte
 * (para que un cambio de subtítulo o un salto en el video no teletransporte las manos, y
 * para que cada llegada se asiente con un rebote mínimo), la mirada que acompaña a la mano
 * que deletrea y el gesto de estar vivo (respirar, parpadear), que se apaga con movimiento
 * reducido.
 */
import { locationPoint } from "./body";
import { clamp, easeInOut, length, sub, type Vec3 } from "./math";
import { mixPose } from "./pose";
import type { BodyPose, HandPose } from "./types";

/** Constante de tiempo del suavizado, en segundos. */
const SMOOTHING = 0.04;

/** Acerca `current` a `target` según el tiempo que pasó desde el cuadro anterior. */
export function smoothPose(current: BodyPose, target: BodyPose, dt: number): BodyPose {
  if (current === target) return target;
  const alpha = 1 - Math.exp(-Math.max(0, dt) / SMOOTHING);
  return alpha >= 0.999 ? target : mixPose(current, target, alpha);
}

/** Resorte de la posición de las manos: frecuencia (rad/s) y amortiguación (<1 rebota). */
const SPRING = { frequency: 24, damping: 0.68 } as const;
/** Paso máximo de integración, en segundos. */
const SPRING_STEP = 1 / 120;
/** Un salto de más de esto (un corte en el video, volver a la pestaña) no se anima. */
const SNAP_DISTANCE = 0.9;

interface SpringState {
  position: [number, number, number];
  velocity: [number, number, number];
}

export interface PoseFollower {
  /** La pose a dibujar en este cuadro, dado el objetivo y el tiempo desde el anterior. */
  step(target: BodyPose, dt: number): BodyPose;
}

function stepSpring(state: SpringState, target: Vec3, dt: number): void {
  const { frequency: w, damping: z } = SPRING;
  let left = Math.min(dt, 0.1);
  while (left > 1e-6) {
    const h = Math.min(SPRING_STEP, left);
    left -= h;
    for (let axis = 0; axis < 3; axis += 1) {
      const offset = state.position[axis]! - target[axis]!;
      const acceleration = -w * w * offset - 2 * z * w * state.velocity[axis]!;
      state.velocity[axis] = state.velocity[axis]! + acceleration * h;
      state.position[axis] = state.position[axis]! + state.velocity[axis]! * h;
    }
  }
}

function settle(state: SpringState, target: Vec3): void {
  state.position = [target[0], target[1], target[2]];
  state.velocity = [0, 0, 0];
}

/**
 * Sigue la pose del plan: orientación, forma de la mano y cara con un suavizado corto; la
 * posición de cada mano con un resorte apenas subamortiguado, que llega, se pasa un poco y
 * se asienta. Guarda estado (la velocidad de cada mano): uno por dibujo.
 */
export function createPoseFollower(): PoseFollower {
  let current: BodyPose | null = null;
  const right: SpringState = { position: [0, 0, 0], velocity: [0, 0, 0] };
  const left: SpringState = { position: [0, 0, 0], velocity: [0, 0, 0] };
  const jumped = (target: BodyPose) =>
    length(sub(right.position, target.right.position)) > SNAP_DISTANCE ||
    length(sub(left.position, target.left.position)) > SNAP_DISTANCE;
  const follow = (state: SpringState, hand: HandPose, goal: Vec3, dt: number): HandPose => {
    stepSpring(state, goal, dt);
    return { ...hand, position: [state.position[0], state.position[1], state.position[2]] };
  };
  return {
    step(target, dt) {
      if (!current || jumped(target)) {
        settle(right, target.right.position);
        settle(left, target.left.position);
        current = target;
        return target;
      }
      const smoothed = smoothPose(current, target, dt);
      current = smoothed;
      return {
        ...smoothed,
        right: follow(right, smoothed.right, target.right.position, dt),
        left: follow(left, smoothed.left, target.left.position, dt),
      };
    },
  };
}

export interface IdleMotion {
  /** Subida y bajada del cuerpo al respirar, en unidades del muñeco. */
  readonly bob: number;
  /** 0 = ojos abiertos, 1 = cerrados. */
  readonly blink: number;
  /** Balanceo leve de la cabeza, en radianes. */
  readonly sway: number;
  /** Respiración: −1 exhala, 1 inhala (el pecho se ensancha apenas). */
  readonly breath: number;
}

export const STILL: IdleMotion = { bob: 0, blink: 0, sway: 0, breath: 0 };

/** Un parpadeo de 0,18 s que empieza en `start` (segundos dentro del ciclo). */
const blinkAt = (cycle: number, start: number) =>
  cycle > start && cycle < start + 0.18 ? Math.sin(((cycle - start) / 0.18) * Math.PI) : 0;

/** Respiración, parpadeo y balanceo en el instante `time` (segundos). Determinista. */
export function idleMotion(time: number): IdleMotion {
  // Cada tanto un parpadeo doble: se ve menos mecánico que un ritmo fijo.
  const cycle = time % 9.4;
  const blink = Math.max(blinkAt(cycle, 4.02), blinkAt(cycle, 8.9), blinkAt(cycle, 9.16));
  const breath = Math.sin(time * 1.6);
  return {
    bob: breath * 0.006,
    blink,
    sway: Math.sin(time * 0.7) * 0.02 + Math.sin(time * 0.31) * 0.012,
    breath,
  };
}

export interface Gaze {
  /** Giro hacia los costados, en radianes: positivo hacia la derecha de la pantalla (+x). */
  readonly yaw: number;
  /** Inclinación, en radianes: positivo hacia abajo. */
  readonly pitch: number;
  /** Cuánto mira a la mano (0–1): los ojos se corren y la cabeza acompaña un poco. */
  readonly weight: number;
}

export const AHEAD: Gaze = { yaw: 0, pitch: 0, weight: 0 };

const SPELL = locationPoint("spell", "right");
const EYES: Vec3 = [0, 1.52, 0.3];

/**
 * Hacia dónde mira el personaje: al frente, salvo cuando la mano dominante deletrea (está
 * cerca del lugar del deletreo); ahí la mirada y la cabeza la acompañan un poco, sin dejar
 * de estar de frente a quien mira.
 */
export function gazeAt(pose: BodyPose): Gaze {
  const hand = pose.right.position;
  const weight = 1 - easeInOut((length(sub(hand, SPELL)) - 0.16) / 0.22);
  if (weight <= 0) return AHEAD;
  const [dx, dy, dz] = sub(hand, EYES);
  const depth = Math.max(0.15, dz);
  return {
    yaw: clamp(Math.atan2(dx, depth), -0.9, 0.9) * weight,
    pitch: clamp(Math.atan2(-dy, depth), -0.6, 0.8) * weight,
    weight,
  };
}
