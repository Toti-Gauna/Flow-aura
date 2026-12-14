/**
 * Esqueleto: de una pose a la posición de cada articulación (brazos por cinemática inversa
 * de dos huesos, dedos por cinemática directa). Es puro; lo usan el dibujo 3D y el 2D.
 *
 * Las manos no atraviesan el cuerpo: si una pose deja la mano adentro del torso o de la
 * cabeza, se corre entera hasta apoyarse en la superficie, y el codo gira hacia adelante
 * cuando el brazo cruzaría el pecho.
 */
import { BODY, COLLIDERS, HAND, sideSign, type Collider } from "./body";
import {
  add,
  anyPerpendicular,
  clamp,
  cross,
  dot,
  easeInOut,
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
/** Hacia dónde mira la yema (el lado de la palma) en cada una de las tres falanges. */
export type FingerPads = readonly [Vec3, Vec3, Vec3];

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
  /** Lado de la yema de cada falange, en el mismo orden (la uña va del lado opuesto). */
  readonly pads: readonly [FingerPads, FingerPads, FingerPads, FingerPads, FingerPads];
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

interface LocalHand {
  readonly chains: FingerChain[];
  readonly pads: FingerPads[];
}

/** Dedos y yemas en el espacio local de la mano (muñeca en el origen, dedos +y, palma +z). */
function localHand(shape: HandshapePose, mirror: number): LocalHand {
  const thumb = thumbChain(shape, mirror);
  const chains: FingerChain[] = [thumb.chain];
  const pads: FingerPads[] = [thumb.pads];
  for (const name of FINGER_NAMES) {
    const pose = shape[name];
    const [bx, by] = HAND.fingerBase[name];
    const lengths = HAND.fingerLength[name];
    let rotation = quatFromAxisAngle(Z_AXIS, -pose.spread * SPREAD_MAX * LATERAL[name] * mirror);
    let point: Vec3 = [bx * mirror, by, 0];
    const chain: Vec3[] = [point];
    const pad: Vec3[] = [];
    for (let joint = 0; joint < 3; joint += 1) {
      const angle = clamp(pose.curl[joint]!, -0.2, 1.1) * FINGER_MAX[joint]!;
      rotation = quatMultiply(rotation, quatFromAxisAngle(X_AXIS, angle));
      point = add(point, rotate(rotation, [0, lengths[joint]!, 0]));
      chain.push(point);
      pad.push(rotate(rotation, Z_AXIS));
    }
    chains.push(chain as unknown as FingerChain);
    pads.push(pad as unknown as FingerPads);
  }
  return { chains, pads };
}

/** Dedos en el espacio local de la mano (muñeca en el origen, dedos hacia +y, palma hacia +z). */
export function localFingers(shape: HandshapePose, mirror: number): FingerChain[] {
  return localHand(shape, mirror).chains;
}

function thumbChain(
  shape: HandshapePose,
  mirror: number,
): { chain: FingerChain; pads: FingerPads } {
  const { out, forward, curl } = shape.thumb;
  const spreadAngle = clamp(out, -1, 1) * THUMB_OUT_MAX;
  const lift = clamp(forward, 0, 1) * THUMB_FORWARD_MAX;
  const inPlane: Vec3 = [Math.sin(spreadAngle) * mirror, Math.cos(spreadAngle), 0];
  let direction = normalize(add(scale(inPlane, Math.cos(lift)), scale(Z_AXIS, Math.sin(lift))));
  // El pulgar se dobla hacia el centro de la palma y hacia adelante.
  const towards: Vec3 = normalize([-0.7 * mirror, 0.4, 0.5]);
  const bendAxis = normalize(cross(direction, towards), anyPerpendicular(direction));
  // La yema mira hacia donde se dobla: la parte de `towards` perpendicular al hueso.
  const padOf = (bone: Vec3) =>
    normalize(sub(towards, scale(bone, dot(bone, towards))), anyPerpendicular(bone));
  const [bx, by, bz] = HAND.thumbBase;
  let point: Vec3 = [bx * mirror, by, bz];
  const chain: Vec3[] = [point];
  const pads: Vec3[] = [padOf(direction)];
  point = add(point, scale(direction, HAND.thumbLength[0]));
  chain.push(point);
  for (let joint = 0; joint < 2; joint += 1) {
    direction = rotateAround(direction, bendAxis, clamp(curl[joint]!, 0, 1) * THUMB_MAX[joint]!);
    point = add(point, scale(direction, HAND.thumbLength[joint + 1]!));
    chain.push(point);
    pads.push(padOf(direction));
  }
  return { chain: chain as unknown as FingerChain, pads: pads as unknown as FingerPads };
}

export function solveHand(pose: HandPose, side: HandSide): HandRig {
  // La geometría local es la de la mano derecha; la izquierda es su espejo en x.
  const mirror = side === "right" ? 1 : -1;
  const toWorld = (local: Vec3, origin: Vec3) => add(origin, rotate(pose.rotation, local));
  const wrist = sub(pose.position, rotate(pose.rotation, [0, HAND.palmLength / 2, 0]));
  const half = HAND.palmWidth / 2;
  const local = localHand(pose.shape, mirror);
  const fingers = local.chains.map(
    (chain) => chain.map((point) => toWorld(point, wrist)) as unknown as FingerChain,
  );
  const pads = local.pads.map(
    (pad) => pad.map((direction) => rotate(pose.rotation, direction)) as unknown as FingerPads,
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
    pads: pads as unknown as HandRig["pads"],
  };
}

/* ── Choques con el cuerpo ──────────────────────────────────────────────────────── */

/** Dentro (< 0) o fuera (> 0) del elipsoide engordado en `margin`. */
function insideness(point: Vec3, collider: Collider, margin: number): number {
  let sum = 0;
  for (let axis = 0; axis < 3; axis += 1) {
    const q = (point[axis]! - collider.center[axis]!) / (collider.radius[axis]! + margin);
    sum += q * q;
  }
  return sum - 1;
}

/**
 * Lo mínimo que hay que correr `point`, siguiendo la normal del elipsoide, para dejarlo
 * sobre su superficie (engordada en `margin`). `null` si ya está afuera.
 */
export function exitVector(point: Vec3, collider: Collider, margin: number): Vec3 | null {
  if (insideness(point, collider, margin) >= 0) return null;
  const r: Vec3 = [
    collider.radius[0] + margin,
    collider.radius[1] + margin,
    collider.radius[2] + margin,
  ];
  const q: Vec3 = [
    (point[0] - collider.center[0]) / r[0],
    (point[1] - collider.center[1]) / r[1],
    (point[2] - collider.center[2]) / r[2],
  ];
  // Normal del elipsoide en ese punto; en el centro exacto, hacia adelante.
  const n = normalize([q[0] / r[0], q[1] / r[1], q[2] / r[2]], Z_AXIS);
  // |q + n·t / r|² = 1: la raíz positiva es la distancia hasta salir.
  const a = (n[0] / r[0]) ** 2 + (n[1] / r[1]) ** 2 + (n[2] / r[2]) ** 2;
  const b = 2 * ((q[0] * n[0]) / r[0] + (q[1] * n[1]) / r[1] + (q[2] * n[2]) / r[2]);
  const c = q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - 1;
  const t = (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
  return scale(n, t + 1e-4);
}

/** Puntos de la mano que no pueden quedar adentro del cuerpo, con su radio. */
function handSamples(hand: HandRig): [Vec3, number][] {
  const skin = HAND.palmThickness / 2;
  const samples: [Vec3, number][] = [
    [hand.palmCenter, skin],
    [add(hand.palmCenter, scale(hand.palmNormal, skin)), 0.004],
    [sub(hand.palmCenter, scale(hand.palmNormal, skin)), 0.004],
  ];
  for (const corner of hand.corners) samples.push([corner, skin * 0.7]);
  hand.fingers.forEach((chain, finger) => {
    const radius = finger === 0 ? HAND.thumbRadius : HAND.fingerRadius;
    for (let point = 1; point < 4; point += 1) samples.push([chain[point]!, radius * 0.9]);
  });
  return samples;
}

/**
 * Corre la mano entera (sin cambiar su forma ni su orientación) hasta que ninguna parte
 * quede adentro del torso o de la cabeza. Si ya estaba afuera, la devuelve igual.
 */
export function clearHand(pose: HandPose, side: HandSide): HandRig {
  let hand = solveHand(pose, side);
  let position = pose.position;
  for (let pass = 0; pass < 4; pass += 1) {
    let push: Vec3 | null = null;
    let deepest = 0;
    for (const [point, radius] of handSamples(hand)) {
      for (const collider of COLLIDERS) {
        const exit = exitVector(point, collider, radius);
        if (exit && length(exit) > deepest) {
          deepest = length(exit);
          push = exit;
        }
      }
    }
    if (!push) break;
    position = add(position, push);
    hand = solveHand({ ...pose, position }, side);
  }
  return hand;
}

/* ── Brazo ──────────────────────────────────────────────────────────────────────── */

const UPPER_ARM_RADIUS = 0.06;
const FOREARM_RADIUS = 0.05;
/** Cuánto puede girar el codo hacia adelante para no atravesar el pecho (radianes). */
const SWIVEL_MAX = radians(110);

/** ¿Algún tramo del brazo queda adentro del torso? */
function armHitsTorso(shoulder: Vec3, elbow: Vec3, wrist: Vec3): boolean {
  const torso = COLLIDERS[0]!;
  for (const t of [0.45, 0.75, 1]) {
    const point = add(shoulder, scale(sub(elbow, shoulder), t));
    if (insideness(point, torso, UPPER_ARM_RADIUS) < 0) return true;
  }
  // El tramo pegado a la muñeca puede rozar el pecho cuando la mano lo toca.
  for (const t of [0.2, 0.45, 0.7]) {
    const point = add(elbow, scale(sub(wrist, elbow), t));
    if (insideness(point, torso, FOREARM_RADIUS) < 0) return true;
  }
  return false;
}

/**
 * Brazo de dos huesos: el codo queda en el círculo de soluciones, del lado que cae hacia
 * abajo, afuera y un poco atrás, y del lado opuesto a los dedos (el antebrazo sigue a la
 * mano). Si el brazo cruzaría el pecho, el codo gira hacia adelante lo justo. El hombro
 * acompaña: sube un poco con las señas altas y se adelanta al estirar el brazo. Si la
 * muñeca queda fuera de alcance, el brazo se estira hacia ella y la mano se dibuja donde
 * llega.
 */
export function solveArm(wristTarget: Vec3, side: HandSide, fingerAxis?: Vec3): ArmRig {
  const sign = sideSign(side);
  const lift = easeInOut((wristTarget[1] - 1) / 0.75) * 0.05;
  const lean = easeInOut(wristTarget[2] / 0.6) * 0.03;
  const across = easeInOut((wristTarget[0] * sign + 0.05) / 0.3) * 0.02;
  const shoulder: Vec3 = [
    BODY.shoulder[0] * -sign + across * sign,
    BODY.shoulder[1] + lift,
    BODY.shoulder[2] + lean,
  ];
  const reach = BODY.upperArm + BODY.forearm;
  const toTarget = sub(wristTarget, shoulder);
  const span = clamp(length(toTarget), 0.05, reach * 0.999);
  const axis = normalize(toTarget, [0, -1, 0]);
  const along = (BODY.upperArm ** 2 - BODY.forearm ** 2 + span ** 2) / (2 * span);
  const radius = Math.sqrt(Math.max(0, BODY.upperArm ** 2 - along ** 2));
  const base: Vec3 = [sign * 0.75, -1, -0.45];
  const hint = normalize(fingerAxis ? add(base, scale(fingerAxis, -0.55)) : base);
  const pole = normalize(sub(hint, scale(axis, dot(hint, axis))), anyPerpendicular(axis));
  const middle = add(shoulder, scale(axis, along));
  const wrist = add(shoulder, scale(axis, span));
  const twist = cross(axis, pole);
  // Girar el codo hacia el lado que lo lleva adelante.
  const turn = twist[2] >= 0 ? 1 : -1;
  const elbowAt = (angle: number) =>
    add(
      middle,
      add(scale(pole, radius * Math.cos(angle)), scale(twist, radius * Math.sin(angle) * turn)),
    );
  let elbow = elbowAt(0);
  if (radius > 1e-4 && armHitsTorso(shoulder, elbow, wrist)) {
    // El menor giro que despeja el pecho: primero en pasos, después por bisección.
    let low = 0;
    let high = SWIVEL_MAX;
    const steps = 8;
    for (let step = 1; step <= steps; step += 1) {
      const angle = (SWIVEL_MAX * step) / steps;
      if (!armHitsTorso(shoulder, elbowAt(angle), wrist)) {
        high = angle;
        break;
      }
      low = angle;
    }
    for (let pass = 0; pass < 6; pass += 1) {
      const angle = (low + high) / 2;
      if (armHitsTorso(shoulder, elbowAt(angle), wrist)) low = angle;
      else high = angle;
    }
    elbow = elbowAt(high);
  }
  return { shoulder, elbow, wrist };
}

const Y_AXIS: Vec3 = [0, 1, 0];

function solveLimb(pose: HandPose, side: HandSide): LimbRig {
  const hand = clearHand(pose, side);
  const arm = solveArm(hand.wrist, side, rotate(pose.rotation, Y_AXIS));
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
