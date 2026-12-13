import type { ModelGesture } from "./classifier";
import { fingerExtension, pinchGap } from "./features";
import type { HandLandmarks } from "./pose";

/**
 * Señas de una mano para la contraseña con señas: un alfabeto chico de formas fáciles de
 * hacer y de distinguir, que sale de qué dedos están estirados. `SignReader` convierte los
 * cuadros de la cámara en una secuencia: cada seña cuenta cuando se sostiene un momento.
 */

export type Sign =
  "fist" | "one" | "peace" | "three" | "four" | "open" | "thumb" | "rock" | "call" | "ele" | "ok";

export const SIGNS: readonly Sign[] = [
  "fist",
  "one",
  "peace",
  "three",
  "four",
  "open",
  "thumb",
  "rock",
  "call",
  "ele",
  "ok",
];

/** Qué dedos van estirados en cada seña: pulgar, índice, medio, anular, meñique. */
const SHAPES: Record<
  Exclude<Sign, "ok">,
  readonly [boolean, boolean, boolean, boolean, boolean]
> = {
  fist: [false, false, false, false, false],
  one: [false, true, false, false, false],
  peace: [false, true, true, false, false],
  three: [false, true, true, true, false],
  four: [false, true, true, true, true],
  open: [true, true, true, true, true],
  thumb: [true, false, false, false, false],
  rock: [false, true, false, false, true],
  call: [true, false, false, false, true],
  ele: [true, true, false, false, false],
};

/** Señas en las que el pulgar no define nada (se acepta estirado o guardado). */
const THUMB_FREE: ReadonlySet<Sign> = new Set<Sign>(["one", "peace", "three", "rock"]);

/** Un dedo cuenta como estirado desde acá, y como doblado hasta acá. En el medio, duda. */
const UP = 0.62;
const DOWN = 0.38;

/**
 * La seña que hace la mano, o `null` si no es ninguna clara. "OK" es el pulgar tocando el
 * índice con los otros tres dedos estirados.
 */
export function classifySign(
  hand: HandLandmarks,
  world?: HandLandmarks,
  gesture?: ModelGesture,
): Sign | null {
  if (hand.length < 21) return null;
  const geometric = signFromShape(hand, world);
  // La red de gestos desempata donde la geometría duda: el pulgar arriba visto de costado se
  // confunde con un puño, y una palma abierta inclinada a veces no da ninguna seña clara.
  if (gesture && gesture.score >= NETWORK_HINT) {
    if (gesture.name === "Thumb_Up" && (geometric === null || geometric === "fist")) {
      return "thumb";
    }
    if (gesture.name === "Open_Palm" && geometric === null) return "open";
  }
  return geometric;
}

/** Confianza de la red de gestos desde la que su opinión desempata. */
const NETWORK_HINT = 0.6;

function signFromShape(hand: HandLandmarks, world?: HandLandmarks): Sign | null {
  const values = fingerExtension(hand, world);
  const [, , middle, ring, pinky] = values;
  if (pinchGap(hand, world) < 0.3 && middle > UP && ring > UP && pinky > UP) return "ok";
  let best: Sign | null = null;
  for (const sign of SIGNS) {
    if (sign === "ok") continue;
    const shape = SHAPES[sign];
    const fits = shape.every((up, finger) => {
      if (finger === 0 && THUMB_FREE.has(sign)) return true;
      const value = values[finger] ?? 0;
      return up ? value > UP : value < DOWN;
    });
    // De las que entran, gana la más exigente (la que fija el pulgar).
    if (fits && (best === null || THUMB_FREE.has(best))) best = sign;
  }
  return best;
}

export interface SignReaderOptions {
  /** Tiempo sosteniendo la seña para que cuente (ms). */
  holdMs?: number;
  /** Cuadros seguidos sin esa seña que cortan la cuenta. */
  graceFrames?: number;
}

export interface SignReaderState {
  /** La seña que se está sosteniendo (o la última que contó, hasta que se suelte). */
  sign: Sign | null;
  /** Avance de la seña actual, de 0 a 1. */
  progress: number;
  /** Ya contó: hay que cambiar de seña o bajar la mano para la próxima. */
  armed: boolean;
}

/**
 * Lee una secuencia de señas. Una seña cuenta al sostenerla `holdMs`; para la siguiente hay
 * que soltarla (hacer otra forma o sacar la mano), así la misma seña puede ir dos veces
 * seguidas y nunca cuenta doble sin querer.
 */
export class SignReader {
  private readonly holdMs: number;
  private readonly graceFrames: number;
  private candidate: { sign: Sign; since: number; misses: number } | null = null;
  /** La seña que ya contó y todavía no se soltó. */
  private fired: Sign | null = null;
  private released = 0;
  private progress = 0;

  constructor(options: SignReaderOptions = {}) {
    this.holdMs = options.holdMs ?? 650;
    this.graceFrames = options.graceFrames ?? 3;
  }

  get state(): SignReaderState {
    return {
      sign: this.fired ?? this.candidate?.sign ?? null,
      progress: this.fired ? 1 : this.progress,
      armed: this.fired === null,
    };
  }

  reset(): void {
    this.candidate = null;
    this.fired = null;
    this.released = 0;
    this.progress = 0;
  }

  /** Procesa un cuadro (`sign`: lo que dio `classifySign`). Devuelve la seña que acaba de contar. */
  update(sign: Sign | null, t: number): Sign | null {
    if (this.fired) {
      if (sign === this.fired) {
        this.released = 0;
        return null;
      }
      // Se soltó: unos cuadros de gracia para que un parpadeo del modelo no la repita.
      if (++this.released < this.graceFrames) return null;
      this.fired = null;
      this.released = 0;
      this.candidate = null;
      this.progress = 0;
    }
    if (sign === null) {
      if (this.candidate && ++this.candidate.misses >= this.graceFrames) {
        this.candidate = null;
        this.progress = 0;
      }
      return null;
    }
    if (!this.candidate || this.candidate.sign !== sign) {
      this.candidate = { sign, since: t, misses: 0 };
      this.progress = 0;
      return null;
    }
    this.candidate.misses = 0;
    this.progress = Math.min(1, (t - this.candidate.since) / this.holdMs);
    if (this.progress < 1) return null;
    this.fired = sign;
    this.candidate = null;
    return sign;
  }
}

/** Cantidad de señas de una contraseña. */
export const SIGN_PASSWORD_MIN = 3;
export const SIGN_PASSWORD_MAX = 6;

/** La secuencia como texto, para hashearla igual que un PIN. */
export function encodeSigns(signs: readonly Sign[]): string {
  return signs.join(">");
}
