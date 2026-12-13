/**
 * De los datos legibles a la pose numérica, y la mezcla entre poses.
 */
import { handRotation, locationPoint } from "./body";
import { handshape, mixHandshape } from "./handshapes";
import { lerp, lerpVec, slerp } from "./math";
import type {
  BodyPose,
  BrowsName,
  Direction,
  FacePose,
  FaceTarget,
  HandPose,
  HandSide,
  HandTarget,
  LocationName,
  MouthName,
  SignStep,
} from "./types";

/** Un `HandTarget` sin huecos (después de heredar del paso anterior). */
export interface FullHandTarget {
  readonly shape: string;
  readonly at: LocationName;
  readonly offset: readonly [number, number, number];
  readonly palm: Direction;
  readonly fingers: Direction;
}

export const REST_TARGET: FullHandTarget = {
  shape: "relaxed",
  at: "rest",
  offset: [0, 0, 0],
  palm: "back",
  fingers: "down",
};

const BROWS: Readonly<Record<BrowsName, { brows: number; browTilt: number }>> = {
  neutral: { brows: 0, browTilt: 0 },
  raised: { brows: 1, browTilt: 0 },
  furrowed: { brows: -1, browTilt: 0 },
  sad: { brows: 0.35, browTilt: 1 },
};

const MOUTHS: Readonly<Record<MouthName, { smile: number; open: number; round: number }>> = {
  neutral: { smile: 0.25, open: 0, round: 0 },
  smile: { smile: 1, open: 0.2, round: 0 },
  frown: { smile: -0.9, open: 0, round: 0 },
  open: { smile: 0, open: 0.85, round: 0.25 },
  round: { smile: 0, open: 0.55, round: 1 },
  tight: { smile: -0.15, open: 0, round: 0.45 },
};

export const NEUTRAL_FACE: FacePose = {
  ...BROWS.neutral,
  ...MOUTHS.neutral,
  nod: 0,
  shake: 0,
  tilt: 0,
};

export function resolveHand(target: FullHandTarget, side: HandSide): HandPose {
  return {
    position: locationPoint(target.at, side, target.offset),
    rotation: handRotation(target.palm, target.fingers, side),
    shape: handshape(target.shape),
  };
}

export function resolveFace(target: FaceTarget | undefined): FacePose {
  if (!target) return NEUTRAL_FACE;
  return {
    ...BROWS[target.brows ?? "neutral"],
    ...MOUTHS[target.mouth ?? "neutral"],
    nod: target.nod ?? 0,
    shake: target.shake ?? 0,
    tilt: target.tilt ?? 0,
  };
}

/** Pose de descanso: manos abajo y relajadas, cara neutra. */
export const REST_POSE: BodyPose = {
  right: resolveHand(REST_TARGET, "right"),
  left: resolveHand(REST_TARGET, "left"),
  face: NEUTRAL_FACE,
};

const inherit = (previous: FullHandTarget, next: HandTarget): FullHandTarget => ({
  shape: next.shape ?? previous.shape,
  at: next.at ?? previous.at,
  // Un lugar nuevo sin corrimiento propio no arrastra el corrimiento del anterior.
  offset: next.offset ?? (next.at ? [0, 0, 0] : previous.offset),
  palm: next.palm ?? previous.palm,
  fingers: next.fingers ?? previous.fingers,
});

/**
 * Las poses de cada paso de una seña. Cada mano hereda del paso anterior lo que no se
 * indica; una mano que la seña no nombra queda en descanso.
 */
export function resolveSteps(steps: readonly SignStep[]): BodyPose[] {
  let hand = REST_TARGET;
  let other: FullHandTarget | null = null;
  let face: FaceTarget | undefined;
  return steps.map((step) => {
    if (step.hand) hand = inherit(hand, step.hand);
    if (step.other === "mirror") other = hand;
    else if (step.other) other = inherit(other ?? REST_TARGET, step.other);
    if (step.face) face = { ...face, ...step.face };
    return {
      right: resolveHand(hand, "right"),
      left: resolveHand(other ?? REST_TARGET, "left"),
      face: resolveFace(face),
    };
  });
}

function mixHand(a: HandPose, b: HandPose, t: number, shapeT: number): HandPose {
  return {
    position: lerpVec(a.position, b.position, t),
    rotation: slerp(a.rotation, b.rotation, t),
    shape: mixHandshape(a.shape, b.shape, shapeT),
  };
}

function mixFace(a: FacePose, b: FacePose, t: number): FacePose {
  return {
    brows: lerp(a.brows, b.brows, t),
    browTilt: lerp(a.browTilt, b.browTilt, t),
    smile: lerp(a.smile, b.smile, t),
    open: lerp(a.open, b.open, t),
    round: lerp(a.round, b.round, t),
    nod: lerp(a.nod, b.nod, t),
    shake: lerp(a.shake, b.shake, t),
    tilt: lerp(a.tilt, b.tilt, t),
  };
}

/**
 * Mezcla dos poses. `shapeT` deja que la forma de la mano se adelante al traslado (los dedos
 * llegan antes que el brazo, como en la coarticulación real); por defecto va con `t`.
 */
export function mixPose(a: BodyPose, b: BodyPose, t: number, shapeT = t): BodyPose {
  if (t <= 0 && shapeT <= 0) return a;
  if (t >= 1 && shapeT >= 1) return b;
  return {
    right: mixHand(a.right, b.right, t, shapeT),
    left: mixHand(a.left, b.left, t, shapeT),
    face: mixFace(a.face, b.face, t),
  };
}
