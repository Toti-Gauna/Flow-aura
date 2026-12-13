/**
 * Línea de tiempo: de señas con pasos a poses clave con tiempo, y la pose en un instante.
 *
 * La coarticulación sale de la estructura: entre dos señas la mano va directo de la última
 * pose de una a la primera de la otra (no pasa por el descanso), la mano que la seña
 * siguiente no usa baja sola, y la forma de la mano se adelanta al traslado del brazo.
 */
import { easeInOut } from "./math";
import { mixPose, resolveSteps, REST_POSE } from "./pose";
import type { BodyPose, SignDefinition } from "./types";

export interface PoseKey {
  /** Segundos desde el inicio del plan. */
  readonly time: number;
  readonly pose: BodyPose;
}

/** Duraciones base, en segundos a velocidad 1. */
export const TIMING = {
  /** Llegar al primer paso de una seña (desde el descanso o desde la seña anterior). */
  enter: 0.36,
  /** Ir de un paso al siguiente dentro de la seña. */
  travel: 0.3,
  /** Pausa en un paso intermedio. */
  hold: 0.12,
  /** Pausa al terminar la seña. */
  finalHold: 0.3,
  /** Deletreo: llegar a la letra y sostenerla. */
  letterEnter: 0.2,
  letterHold: 0.24,
  /** Volver al descanso al final. */
  settle: 0.45,
} as const;

/** La forma de la mano llega cuando el brazo va por esta fracción del traslado. */
const SHAPE_LEAD = 0.7;

export interface SignTiming {
  readonly travel: number;
  readonly hold: number;
  readonly pose: BodyPose;
}

const cache = new WeakMap<SignDefinition, readonly BodyPose[]>();

function stepPoses(sign: SignDefinition): readonly BodyPose[] {
  let poses = cache.get(sign);
  if (!poses) {
    poses = resolveSteps(sign.steps);
    cache.set(sign, poses);
  }
  return poses;
}

/** Corre la mano dominante hacia afuera (para que una letra repetida se note). */
function nudged(pose: BodyPose, amount: number): BodyPose {
  if (amount === 0) return pose;
  const [x, y, z] = pose.right.position;
  return { ...pose, right: { ...pose.right, position: [x - amount, y, z] } };
}

/** Los tramos (traslado + pausa) de una seña, a velocidad 1. */
export function signTimings(sign: SignDefinition, options: { nudge?: number } = {}): SignTiming[] {
  const poses = stepPoses(sign);
  const letter = sign.category === "alfabeto" || sign.category === "numeros";
  const repeat = Math.max(1, sign.repeat ?? 1);
  const total = poses.length * repeat;
  const timings: SignTiming[] = [];
  for (let index = 0; index < total; index += 1) {
    const step = sign.steps[index % poses.length]!;
    const first = index === 0;
    const last = index === total - 1;
    const travel = first ? (letter ? TIMING.letterEnter : TIMING.enter) : TIMING.travel;
    const hold = last ? (letter ? TIMING.letterHold : TIMING.finalHold) : TIMING.hold;
    timings.push({
      travel: travel * (step.travel ?? 1),
      hold: hold * (step.hold ?? 1),
      pose: nudged(poses[index % poses.length]!, options.nudge ?? 0),
    });
  }
  return timings;
}

/** Cuánto dura una seña a velocidad 1 (con su entrada). */
export function signDuration(sign: SignDefinition): number {
  return signTimings(sign).reduce((sum, timing) => sum + timing.travel + timing.hold, 0);
}

/**
 * Agrega las poses clave de una seña a partir de `start`; devuelve cuándo termina (fin de la
 * última pausa). `speed` comprime todos los tiempos.
 */
export function appendSign(
  keys: PoseKey[],
  start: number,
  sign: SignDefinition,
  speed = 1,
  options: { nudge?: number } = {},
): number {
  let time = start;
  for (const timing of signTimings(sign, options)) {
    time += timing.travel / speed;
    keys.push({ time, pose: timing.pose });
    if (timing.hold > 0) {
      time += timing.hold / speed;
      keys.push({ time, pose: timing.pose });
    }
  }
  return time;
}

/** Cierra el plan volviendo al descanso; devuelve cuándo queda en reposo. */
export function appendSettle(keys: PoseKey[], start: number, speed = 1): number {
  const time = start + TIMING.settle / speed;
  keys.push({ time, pose: REST_POSE });
  return time;
}

/** La pose en el instante `time`: interpola entre las dos poses clave vecinas. */
export function samplePose(keys: readonly PoseKey[], time: number): BodyPose {
  const count = keys.length;
  if (count === 0) return REST_POSE;
  if (time <= keys[0]!.time) return keys[0]!.pose;
  if (time >= keys[count - 1]!.time) return keys[count - 1]!.pose;
  let low = 0;
  let high = count - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (keys[middle]!.time <= time) low = middle;
    else high = middle;
  }
  const from = keys[low]!;
  const to = keys[high]!;
  if (from.pose === to.pose) return from.pose;
  const span = to.time - from.time;
  const progress = span > 0 ? (time - from.time) / span : 1;
  return mixPose(from.pose, to.pose, easeInOut(progress), easeInOut(progress / SHAPE_LEAD));
}
