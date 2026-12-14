/**
 * Formas de la mano con nombre. Cada forma se escribe con palabras por dedo (`"straight"`,
 * `"closed"`…) y se resuelve a flexiones por articulación. Una forma nueva o corregida se
 * agrega acá y se usa por nombre en el alfabeto y en el léxico.
 */
import { lerp } from "./math";
import {
  FINGER_NAMES,
  type FingerName,
  type FingerPose,
  type HandshapePose,
  type ThumbPose,
} from "./types";

/** Cómo está un dedo, en palabras. */
export type FingerPreset =
  /** Estirado. */
  | "straight"
  /** Apenas arqueado (mano relajada). */
  | "relaxed"
  /** Arqueado (como sosteniendo una pelota: C). */
  | "curved"
  /** Bien arqueado, la punta va al encuentro del pulgar (O). */
  | "round"
  /** Recto pero doblado desde el nudillo, apuntando hacia adelante de la palma. */
  | "bent"
  /** Doblado a medias desde el nudillo. */
  | "angled"
  /** Nudillo estirado y las dos articulaciones de la punta dobladas (gancho: X). */
  | "hook"
  /** A medio cerrar. */
  | "half"
  /** Cerrado contra la palma. */
  | "closed";

/** Cómo está el pulgar, en palabras. */
export type ThumbPreset =
  /** Estirado hacia el costado (L, Y, mano abierta). */
  | "out"
  /** Estirado y pegado al costado del índice (A). */
  | "along"
  /** Cruzado sobre la palma (B, 4). */
  | "across"
  /** Por delante de los dedos cerrados (S, puño). */
  | "over"
  /** Enfrentado a los dedos, la punta va a tocarlos (O, F, D). */
  | "touch"
  /** Enfrentado y separado de los dedos (C). */
  | "open"
  /** Metido debajo de los dedos doblados (M, N, T). */
  | "tucked";

const FINGER_PRESETS: Readonly<Record<FingerPreset, readonly [number, number, number]>> = {
  straight: [0, 0, 0],
  relaxed: [0.12, 0.18, 0.12],
  curved: [0.3, 0.38, 0.3],
  round: [0.5, 0.7, 0.5],
  bent: [0.95, 0.04, 0],
  angled: [0.5, 0.05, 0],
  hook: [0.05, 0.95, 0.7],
  half: [0.6, 0.7, 0.5],
  closed: [1, 0.95, 0.35],
};

const THUMB_PRESETS: Readonly<Record<ThumbPreset, ThumbPose>> = {
  out: { out: 1, forward: 0.05, curl: [0, 0] },
  along: { out: 0.12, forward: 0.12, curl: [0, 0] },
  across: { out: -0.85, forward: 0.6, curl: [0.53, 0.57] },
  over: { out: -1, forward: 0.95, curl: [0.51, 0.81] },
  touch: { out: 0.15, forward: 0.4, curl: [0.7, 0.3] },
  open: { out: 0.45, forward: 0.8, curl: [0.05, 0.2] },
  tucked: { out: -0.8, forward: 0.7, curl: [0.89, 0.3] },
};

/** Separación entre los dedos, en palabras. */
export type SpreadPreset = "together" | "apart" | "wide";
const SPREAD: Readonly<Record<SpreadPreset, number>> = { together: 0, apart: 0.5, wide: 1 };

/** Una forma de la mano escrita con palabras. */
export interface HandshapeSpec {
  /** Nombre en español para la interfaz y la documentación. */
  readonly label: string;
  readonly thumb: ThumbPreset | ThumbPose;
  readonly index: FingerPreset;
  readonly middle: FingerPreset;
  readonly ring: FingerPreset;
  readonly pinky: FingerPreset;
  /** Separación de los cuatro dedos (por defecto, juntos). */
  readonly spread?: SpreadPreset;
  /** Apertura lateral propia de un dedo (pisa a `spread`): −1 cruzado … 1 separado. */
  readonly fingerSpread?: Partial<Record<FingerName, number>>;
}

const all = (preset: FingerPreset) => ({
  index: preset,
  middle: preset,
  ring: preset,
  pinky: preset,
});

/** Catálogo de formas. Las claves se usan en `alphabet.ts` y `lexicon.ts`. */
export const HANDSHAPES = {
  relaxed: { label: "mano relajada", thumb: "along", ...all("relaxed"), spread: "apart" },
  flat: { label: "mano plana, dedos juntos", thumb: "along", ...all("straight") },
  "flat-thumb-in": {
    label: "mano plana con el pulgar cruzado sobre la palma",
    thumb: "across",
    ...all("straight"),
  },
  open: {
    label: "mano abierta, dedos separados",
    thumb: "out",
    ...all("straight"),
    spread: "wide",
  },
  four: {
    label: "cuatro dedos separados, pulgar cruzado",
    thumb: "across",
    ...all("straight"),
    spread: "apart",
  },
  fist: { label: "puño con el pulgar por delante", thumb: "over", ...all("closed") },
  "fist-thumb-side": {
    label: "puño con el pulgar al costado",
    thumb: { out: 0.24, forward: 0.12, curl: [0, 0.05] },
    ...all("closed"),
  },
  "thumb-up": {
    label: "puño con el pulgar estirado",
    thumb: { out: 0.75, forward: 0.1, curl: [0, 0] },
    ...all("closed"),
  },
  point: {
    label: "índice estirado, el resto cerrado",
    thumb: "over",
    ...all("closed"),
    index: "straight",
  },
  "point-thumb": {
    label: "índice y pulgar estirados en L",
    thumb: "out",
    ...all("closed"),
    index: "straight",
  },
  "two-together": {
    label: "índice y mayor estirados y juntos",
    thumb: "over",
    ...all("closed"),
    index: "straight",
    middle: "straight",
  },
  "two-apart": {
    label: "índice y mayor estirados en V",
    thumb: "over",
    ...all("closed"),
    index: "straight",
    middle: "straight",
    fingerSpread: { index: 0.8, middle: -0.8 },
  },
  "two-crossed": {
    label: "índice y mayor cruzados",
    thumb: "over",
    ...all("closed"),
    index: "straight",
    middle: "angled",
    fingerSpread: { index: -0.9, middle: 0.9 },
  },
  "three-apart": {
    label: "índice, mayor y anular estirados y separados",
    thumb: "across",
    ...all("straight"),
    pinky: "closed",
    spread: "apart",
  },
  "three-together": {
    label: "índice, mayor y anular estirados y juntos",
    thumb: "across",
    ...all("straight"),
    pinky: "closed",
  },
  "three-thumb": {
    label: "pulgar, índice y mayor estirados",
    thumb: "out",
    ...all("closed"),
    index: "straight",
    middle: "straight",
    fingerSpread: { index: 0.8, middle: -0.6 },
  },
  pinky: {
    label: "meñique estirado, el resto cerrado",
    thumb: "over",
    ...all("closed"),
    pinky: "straight",
  },
  "thumb-pinky": {
    label: "pulgar y meñique estirados",
    thumb: "out",
    ...all("closed"),
    pinky: "straight",
    fingerSpread: { pinky: 1 },
  },
  hook: {
    label: "índice en gancho",
    thumb: "over",
    ...all("closed"),
    index: "hook",
  },
  c: { label: "mano en C", thumb: "open", ...all("curved") },
  o: { label: "mano en O: las puntas tocan el pulgar", thumb: "touch", ...all("round") },
  claw: {
    label: "garra: dedos separados y arqueados",
    thumb: "open",
    ...all("curved"),
    spread: "wide",
  },
  "bent-flat": {
    label: "dedos juntos doblados desde el nudillo",
    thumb: "along",
    ...all("bent"),
  },
  "flat-o": {
    label: "puntas de los dedos juntas tocando el pulgar (pico)",
    thumb: { out: -0.07, forward: 0.72, curl: [0, 0] },
    ...all("bent"),
  },
  pinch: {
    label: "índice y pulgar en círculo, el resto estirado",
    thumb: { out: 0.05, forward: 0.5, curl: [0.7, 0] },
    index: "round",
    middle: "straight",
    ring: "straight",
    pinky: "straight",
    spread: "apart",
    fingerSpread: { index: 0 },
  },
  "index-circle": {
    label: "índice estirado; el resto hace un círculo con el pulgar",
    thumb: { out: -0.5, forward: 0.55, curl: [0, 0] },
    index: "straight",
    middle: "round",
    ring: "round",
    pinky: "round",
  },
  "fingers-down-three": {
    label: "índice, mayor y anular doblados sobre el pulgar",
    thumb: "tucked",
    index: "bent",
    middle: "bent",
    ring: "bent",
    pinky: "closed",
  },
  "fingers-down-two": {
    label: "índice y mayor doblados sobre el pulgar",
    thumb: { out: 0.04, forward: 0.46, curl: [0.85, 1] },
    index: "bent",
    middle: "bent",
    ring: "closed",
    pinky: "closed",
  },
  "bent-all": {
    label: "dedos en gancho hacia el pulgar",
    thumb: { out: -0.75, forward: 0.79, curl: [0.69, 0.89] },
    ...all("hook"),
  },
  k: {
    label: "índice arriba, mayor hacia adelante, pulgar entre los dos",
    thumb: { out: 0.1, forward: 0.6, curl: [0, 0] },
    index: "straight",
    middle: "angled",
    ring: "closed",
    pinky: "closed",
    fingerSpread: { index: 0.4 },
  },
  "thumb-between": {
    label: "puño con el pulgar asomando entre índice y mayor",
    thumb: { out: -0.2, forward: 0.75, curl: [0.1, 0.1] },
    ...all("closed"),
    index: "half",
  },
  "thumb-ring": {
    label: "pulgar toca el anular; índice, mayor y meñique estirados",
    thumb: { out: -0.4, forward: 0.6, curl: [0.3, 0.1] },
    index: "straight",
    middle: "straight",
    ring: "round",
    pinky: "straight",
    spread: "apart",
  },
  "thumb-middle": {
    label: "pulgar toca el mayor; índice, anular y meñique estirados",
    thumb: { out: 0.2, forward: 0.55, curl: [0.6, 0.2] },
    index: "straight",
    middle: "round",
    ring: "straight",
    pinky: "straight",
    spread: "apart",
  },
  "thumb-pinky-touch": {
    label: "pulgar toca el meñique; los otros tres estirados",
    thumb: { out: -0.78, forward: 0.51, curl: [0.29, 0.11] },
    index: "straight",
    middle: "straight",
    ring: "straight",
    pinky: "round",
    spread: "apart",
  },
} as const satisfies Record<string, HandshapeSpec>;

export type HandshapeName = keyof typeof HANDSHAPES;

export const isHandshapeName = (name: string): name is HandshapeName => name in HANDSHAPES;

/** Cuánto se abre cada dedo con la separación general (el mayor queda de eje). */
const SPREAD_WEIGHT: Readonly<Record<FingerName, number>> = {
  index: 1,
  middle: 0,
  ring: 0.55,
  pinky: 1,
};

/** Pasa una forma escrita con palabras a flexiones por articulación. */
export function resolveHandshape(spec: HandshapeSpec): HandshapePose {
  const base = SPREAD[spec.spread ?? "together"];
  const finger = (name: FingerName): FingerPose => ({
    curl: FINGER_PRESETS[spec[name]],
    spread: spec.fingerSpread?.[name] ?? base * SPREAD_WEIGHT[name],
  });
  return {
    thumb: typeof spec.thumb === "string" ? THUMB_PRESETS[spec.thumb] : spec.thumb,
    index: finger("index"),
    middle: finger("middle"),
    ring: finger("ring"),
    pinky: finger("pinky"),
  };
}

const cache = new Map<string, HandshapePose>();

/** La forma con ese nombre, ya en números. Un nombre desconocido es un error de datos. */
export function handshape(name: string): HandshapePose {
  const cached = cache.get(name);
  if (cached) return cached;
  if (!isHandshapeName(name)) throw new Error(`Forma de mano desconocida: "${name}"`);
  const pose = resolveHandshape(HANDSHAPES[name]);
  cache.set(name, pose);
  return pose;
}

const mixFinger = (a: FingerPose, b: FingerPose, t: number): FingerPose => ({
  curl: [
    lerp(a.curl[0], b.curl[0], t),
    lerp(a.curl[1], b.curl[1], t),
    lerp(a.curl[2], b.curl[2], t),
  ],
  spread: lerp(a.spread, b.spread, t),
});

/** Mezcla dos formas, articulación por articulación. */
export function mixHandshape(a: HandshapePose, b: HandshapePose, t: number): HandshapePose {
  if (a === b || t <= 0) return a;
  if (t >= 1) return b;
  const fingers = Object.fromEntries(
    FINGER_NAMES.map((name) => [name, mixFinger(a[name], b[name], t)]),
  ) as Record<FingerName, FingerPose>;
  return {
    thumb: {
      out: lerp(a.thumb.out, b.thumb.out, t),
      forward: lerp(a.thumb.forward, b.thumb.forward, t),
      curl: [lerp(a.thumb.curl[0], b.thumb.curl[0], t), lerp(a.thumb.curl[1], b.thumb.curl[1], t)],
    },
    ...fingers,
  };
}
