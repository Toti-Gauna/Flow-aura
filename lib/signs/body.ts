/**
 * Medidas del cuerpo y lugares con nombre. El espacio es el de quien mira: +x a la derecha
 * de la pantalla, +y arriba, +z hacia quien mira. El personaje mira de frente, así que su
 * mano derecha (la dominante) queda a la izquierda de la pantalla (x negativa).
 *
 * Las unidades son propias del muñeco: mide unas 2 de alto y la cabeza, 0,72.
 */
import {
  add,
  cross,
  dot,
  normalize,
  quatFromBasis,
  scale,
  sub,
  type Quat,
  type Vec3,
} from "./math";
import type { BaseDirection, Direction, HandSide, LocationName } from "./types";

/** −1 para la mano derecha del personaje (izquierda de la pantalla), +1 para la izquierda. */
export const sideSign = (side: HandSide) => (side === "right" ? -1 : 1);

export const BODY = {
  /** Hombro derecho; el izquierdo es su espejo en x. */
  shoulder: [-0.3, 1.02, 0] as Vec3,
  upperArm: 0.33,
  forearm: 0.31,
  headCenter: [0, 1.5, 0.02] as Vec3,
  headRadius: 0.36,
  neck: [0, 1.12, 0] as Vec3,
  /** Centro del torso y sus radios (ancho, alto, profundidad). */
  torsoCenter: [0, 0.68, 0] as Vec3,
  torsoRadius: [0.31, 0.44, 0.215] as Vec3,
} as const;

/** Un volumen del cuerpo que las manos y los brazos no atraviesan. */
export interface Collider {
  readonly center: Vec3;
  readonly radius: Vec3;
}

/**
 * Torso y cabeza como elipsoides. Las manos pueden tocarlos (muchas señas apoyan la mano en
 * el pecho o en la cara) pero no meterse adentro: el esqueleto las corre hasta la superficie.
 */
export const COLLIDERS: readonly Collider[] = [
  { center: BODY.torsoCenter, radius: BODY.torsoRadius },
  { center: BODY.headCenter, radius: [0.35, 0.34, 0.33] },
];

export const HAND = {
  /** De la muñeca a los nudillos. Las manos son grandes a propósito: son lo que hay que leer. */
  palmLength: 0.22,
  palmWidth: 0.26,
  palmThickness: 0.088,
  fingerRadius: 0.029,
  thumbRadius: 0.034,
  /**
   * Radio de cada falange al empezar, relativo a `fingerRadius` (el pulgar, a `thumbRadius`):
   * los dedos se afinan hacia la punta. El último valor es el de la yema.
   */
  fingerTaper: {
    thumb: [1.3, 1.02, 0.94, 0.84],
    index: [1.06, 0.98, 0.92, 0.84],
    middle: [1.08, 1, 0.94, 0.86],
    ring: [1.03, 0.96, 0.9, 0.82],
    pinky: [0.92, 0.86, 0.8, 0.74],
  },
  /** Base de cada dedo en la mano derecha: `[x hacia el pulgar, y hacia los dedos]`. */
  fingerBase: {
    index: [0.093, 0.22],
    middle: [0.031, 0.232],
    ring: [-0.031, 0.222],
    pinky: [-0.093, 0.198],
  },
  /** Largo de las tres falanges. */
  fingerLength: {
    index: [0.108, 0.072, 0.06],
    middle: [0.118, 0.078, 0.064],
    ring: [0.108, 0.072, 0.06],
    pinky: [0.086, 0.058, 0.052],
  },
  thumbBase: [0.112, 0.055, 0.016] as Vec3,
  thumbLength: [0.08, 0.075, 0.062],
} as const;

const DIRECTIONS: Readonly<Record<BaseDirection, readonly [number, number, number]>> = {
  forward: [0, 0, 1],
  back: [0, 0, -1],
  up: [0, 1, 0],
  down: [0, -1, 0],
  // "in" y "out" se escriben para la mano derecha de la pantalla y se espejan por lado.
  in: [-1, 0, 0],
  out: [1, 0, 0],
};

/** Vector unitario de una dirección (simple o combinada) para la mano de ese lado. */
export function directionVector(direction: Direction, side: HandSide): Vec3 {
  const sign = sideSign(side);
  let sum: Vec3 = [0, 0, 0];
  for (const part of direction.split("-") as BaseDirection[]) {
    const [x, y, z] = DIRECTIONS[part];
    sum = add(sum, [x * sign, y, z]);
  }
  return normalize(sum);
}

/**
 * Orientación de la mano: el eje Y local sigue a los dedos, el Z local sale de la palma y el
 * X local queda del lado del pulgar en la mano derecha (en la izquierda, del meñique).
 */
export function handRotation(palm: Direction, fingers: Direction, side: HandSide): Quat {
  const y = directionVector(fingers, side);
  const wanted = directionVector(palm, side);
  const projected = sub(wanted, scale(y, dot(wanted, y)));
  // Palma y dedos en la misma línea no definen una mano: se elige una palma perpendicular.
  const fallback = Math.abs(y[2]) < 0.9 ? ([0, 0, 1] as Vec3) : ([0, 1, 0] as Vec3);
  const z = normalize(projected, normalize(sub(fallback, scale(y, dot(fallback, y)))));
  const x = cross(y, z);
  return quatFromBasis(x, y, z);
}

/** Lugares: `[hacia afuera, arriba, adelante]`; "afuera" se espeja según la mano. */
const LOCATIONS: Readonly<Record<LocationName, readonly [number, number, number]>> = {
  rest: [0.38, 0.3, 0.1],
  neutral: [0.25, 0.86, 0.44],
  center: [0.02, 0.86, 0.46],
  spell: [0.36, 1.04, 0.42],
  front: [0.16, 0.94, 0.66],
  side: [0.52, 0.94, 0.34],
  high: [0.34, 1.88, 0.3],
  forehead: [0.04, 1.72, 0.42],
  temple: [0.3, 1.68, 0.3],
  eye: [0.14, 1.6, 0.44],
  nose: [0, 1.5, 0.47],
  mouth: [0, 1.36, 0.46],
  chin: [0, 1.22, 0.42],
  cheek: [0.28, 1.4, 0.36],
  ear: [0.4, 1.52, 0.16],
  neck: [0, 1.1, 0.3],
  shoulder: [0.3, 1.1, 0.2],
  chest: [0, 0.88, 0.3],
  heart: [-0.13, 0.9, 0.3],
  belly: [0, 0.6, 0.31],
};

/** Posición de un lugar con nombre para la mano de ese lado, más un corrimiento. */
export function locationPoint(name: LocationName, side: HandSide, offset?: Vec3): Vec3 {
  const sign = sideSign(side);
  const [out, up, forward] = LOCATIONS[name];
  // El corazón está siempre del lado izquierdo del personaje, sea cual sea la mano.
  const x = name === "heart" ? 0.13 : out * sign;
  const [dx, dy, dz] = offset ?? [0, 0, 0];
  return [x + dx * sign, up + dy, forward + dz];
}

export const LOCATION_NAMES = Object.keys(LOCATIONS) as LocationName[];
