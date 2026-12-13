/**
 * Esqueleto: de una pose a la posición de cada articulación (brazos por cinemática inversa
 * de dos huesos, dedos por cinemática directa). Es puro; lo usan el dibujo 3D y el 2D.
 */
import { BODY, HAND, sideSign } from "./body";
import {
  add,
  anyPerpendicular,
  clamp,
  cross,
  dot,
  length,
  normalize,
  quatFromAxisAngle,
  quatMultiply,
  radians,
  rotate,
  rotateAround,
  scale,
  sub,
  type Quat,
  type Vec3,
} from "./math";
import {
  FINGER_NAMES,
  type BodyPose,
  type FingerName,
  type HandPose,
  type HandshapePose,
  type HandSide,
} from "./types";

/** Flexión máxima de nudillo, articulación media y punta. */
const FINGER_MAX = [radians(88), radians(105), radians(80)] as const;
const THUMB_MAX = [radians(50), radians(80)] as const;
const SPREAD_MAX = radians(17);
const THUMB_OUT_MAX = radians(80);
const THUMB_FORWARD_MAX = radians(75);

/** Hacia qué lado abre cada dedo con `spread` positivo (+1 = hacia el pulgar). */
const LATERAL: Readonly<Record<FingerName, number>> = { index: 1, middle: 1, ring: -1, pinky: -1 };

const X_AXIS: Vec3 = [1, 0, 0];
const Z_AXIS: Vec3 = [0, 0, 1];

/** Cadena de un dedo: base, dos articulaciones y la punta. */
export type FingerChain = readonly [Vec3, Vec3, Vec3, Vec3];

export interface HandRig {
  readonly wrist: Vec3;
  readonly rotation: Quat;
  readonly palmCenter: Vec3;
  /** Hacia dónde mira la palma. */
  readonly palmNormal: Vec3;
  /** Esquinas de la palma: muñeca (lado pulgar, lado meñique) y nudillos (meñique, índice). */
  readonly corners: readonly [Vec3, Vec3, Vec3, Vec3];
  /** Pulgar, índice, mayor, anular y meñique. */
  readonly fingers: readonly [FingerChain, FingerChain, FingerChain, FingerChain, FingerChain];
}

export interface ArmRig {
  readonly shoulder: Vec3;
  readonly elbow: Vec3;
  readonly wrist: Vec3;
}

export interface LimbRig {
  readonly arm: ArmRig;
  readonly hand: HandRig;
}

export interface Skeleton {
  readonly right: LimbRig;
  readonly left: LimbRig;
}

/** Dedos en el espacio local de la mano (muñeca en el origen, dedos hacia +y, palma hacia +z). */
export function localFingers(shape: HandshapePose, mirror: number): FingerChain[] {
  const chains: FingerChain[] = [thumbChain(shape, mirror)];
  for (const name of FINGER_NAMES) {
    const pose = shape[name];
    const [bx, by] = HAND.fingerBase[name];
    const lengths = HAND.fingerLength[name];
    let rotation = quatFromAxisAngle(Z_AXIS, -pose.spread * SPREAD_MAX * LATERAL[name] * mirror);
    let point: Vec3 = [bx * mirror, by, 0];
    const chain: Vec3[] = [point];
    for (let joint = 0; joint < 3; joint += 1) {
      const angle = clamp(pose.curl[joint]!, -0.2, 1.1) * FINGER_MAX[joint]!;
      rotation = quatMultiply(rotation, quatFromAxisAngle(X_AXIS, angle));
      point = add(point, rotate(rotation, [0, lengths[joint]!, 0]));
      chain.push(point);
    }
    chains.push(chain as unknown as FingerChain);
  }
  return chains;
}

function thumbChain(shape: HandshapePose, mirror: number): FingerChain {
  const { out, forward, curl } = shape.thumb;
  const spreadAngle = clamp(out, -1, 1) * THUMB_OUT_MAX;
  const lift = clamp(forward, 0, 1) * THUMB_FORWARD_MAX;
  const inPlane: Vec3 = [Math.sin(spreadAngle) * mirror, Math.cos(spreadAngle), 0];
  let direction = normalize(add(scale(inPlane, Math.cos(lift)), scale(Z_AXIS, Math.sin(lift))));
  // El pulgar se dobla hacia el centro de la palma y hacia adelante.
  const towards: Vec3 = normalize([-0.7 * mirror, 0.4, 0.5]);
  const bendAxis = normalize(cross(direction, towards), anyPerpendicular(direction));
  const [bx, by, bz] = HAND.thumbBase;
  let point: Vec3 = [bx * mirror, by, bz];
  const chain: Vec3[] = [point];
  point = add(point, scale(direction, HAND.thumbLength[0]));
  chain.push(point);
  for (let joint = 0; joint < 2; joint += 1) {
    direction = rotateAround(direction, bendAxis, clamp(curl[joint]!, 0, 1) * THUMB_MAX[joint]!);
    point = add(point, scale(direction, HAND.thumbLength[joint + 1]!));
    chain.push(point);
  }
  return chain as unknown as FingerChain;
}

export function solveHand(pose: HandPose, side: HandSide): HandRig {
  // La geometría local es la de la mano derecha; la izquierda es su espejo en x.
  const mirror = side === "right" ? 1 : -1;
  const toWorld = (local: Vec3, origin: Vec3) => add(origin, rotate(pose.rotation, local));
  const wrist = sub(pose.position, rotate(pose.rotation, [0, HAND.palmLength / 2, 0]));
  const half = HAND.palmWidth / 2;
  const fingers = localFingers(pose.shape, mirror).map(
    (chain) => chain.map((point) => toWorld(point, wrist)) as unknown as FingerChain,
  );
  return {
    wrist,
    rotation: pose.rotation,
    palmCenter: pose.position,
    palmNormal: rotate(pose.rotation, Z_AXIS),
    corners: [
      toWorld([half * 0.8 * mirror, 0, 0], wrist),
      toWorld([-half * 0.8 * mirror, 0, 0], wrist),
      toWorld([-half * mirror, HAND.palmLength * 0.92, 0], wrist),
      toWorld([half * mirror, HAND.palmLength, 0], wrist),
    ],
    fingers: fingers as unknown as HandRig["fingers"],
  };
}

/**
 * Brazo de dos huesos: el codo queda en el círculo de soluciones, del lado que cae hacia
 * abajo, afuera y un poco atrás. Si la muñeca queda fuera de alcance, el brazo se estira
 * hacia ella y la mano se dibuja donde llega.
 */
export function solveArm(wristTarget: Vec3, side: HandSide): ArmRig {
  const sign = sideSign(side);
  const shoulder: Vec3 = [BODY.shoulder[0] * -sign, BODY.shoulder[1], BODY.shoulder[2]];
  const reach = BODY.upperArm + BODY.forearm;
  const toTarget = sub(wristTarget, shoulder);
  const span = clamp(length(toTarget), 0.05, reach * 0.999);
  const axis = normalize(toTarget, [0, -1, 0]);
  const along = (BODY.upperArm ** 2 - BODY.forearm ** 2 + span ** 2) / (2 * span);
  const radius = Math.sqrt(Math.max(0, BODY.upperArm ** 2 - along ** 2));
  const hint: Vec3 = normalize([sign * 0.75, -1, -0.45]);
  const pole = normalize(sub(hint, scale(axis, dot(hint, axis))), anyPerpendicular(axis));
  return {
    shoulder,
    elbow: add(add(shoulder, scale(axis, along)), scale(pole, radius)),
    wrist: add(shoulder, scale(axis, span)),
  };
}

function solveLimb(pose: HandPose, side: HandSide): LimbRig {
  const hand = solveHand(pose, side);
  const arm = solveArm(hand.wrist, side);
  const shift = sub(arm.wrist, hand.wrist);
  if (length(shift) < 1e-6) return { arm, hand };
  // Fuera de alcance: la mano entera se corre a donde llegó la muñeca.
  const move = (point: Vec3) => add(point, shift);
  return {
    arm,
    hand: {
      ...hand,
      wrist: arm.wrist,
      palmCenter: move(hand.palmCenter),
      corners: hand.corners.map(move) as unknown as HandRig["corners"],
      fingers: hand.fingers.map((chain) => chain.map(move)) as unknown as HandRig["fingers"],
    },
  };
}

/** Todas las articulaciones de brazos y manos para una pose. */
export function solveSkeleton(pose: BodyPose): Skeleton {
  return { right: solveLimb(pose.right, "right"), left: solveLimb(pose.left, "left") };
}
