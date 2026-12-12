import { fingerExtension, handEmbedding, pinchGap, smoothstep } from "./features";
import type { HandLandmarks, Pose } from "./pose";

/**
 * Qué pose hace una mano, combinando tres fuentes y el tiempo:
 *
 * 1. Geometría: qué dedos están estirados y si el pulgar toca el índice (con los puntos 3D).
 * 2. El modelo: la red de MediaPipe Gesture Recognizer, que clasifica la mano entera.
 * 3. Lo aprendido: un modelo personal (vecinos más cercanos) con muestras de la mano de
 *    quien usa la app, tomadas en el tutorial.
 *
 * Cada fuente da un puntaje por pose; se promedian con pesos, se suavizan en el tiempo y la
 * pose solo cambia cuando otra le saca ventaja (histéresis): un cuadro raro no la mueve.
 */

export const POSES: readonly Pose[] = ["open", "pinch", "fist", "point", "none"];

export type PoseScores = Record<Pose, number>;

const zero = (): PoseScores => ({ open: 0, pinch: 0, fist: 0, point: 0, none: 0 });

/** Lo que dice la red de gestos de MediaPipe sobre una mano. */
export interface ModelGesture {
  /** Categoría del modelo: `Closed_Fist`, `Open_Palm`, `Pointing_Up`, `Victory`… */
  name: string;
  /** Confianza, de 0 a 1. */
  score: number;
}

/** Categorías del modelo que son una de las poses de la app. Las demás son "ninguna". */
const MODEL_POSE: Record<string, Pose> = {
  Closed_Fist: "fist",
  Open_Palm: "open",
  Pointing_Up: "point",
  Victory: "none",
  Thumb_Up: "none",
  Thumb_Down: "none",
  ILoveYou: "none",
};

/** Separación pulgar–índice (en tamaños de mano) para entrar a la pinza y para salir. */
export const PINCH_ENTER = 0.3;
export const PINCH_EXIT = 0.44;

/**
 * Puntajes por geometría. `pinching` dice si la pose actual ya es la pinza: para soltarla hay
 * que abrir más los dedos de lo que hizo falta para hacerla (así no parpadea en el borde).
 */
export function geometricScores(
  hand: HandLandmarks,
  world?: HandLandmarks,
  pinching = false,
): PoseScores {
  const scores = zero();
  if (hand.length < 21) {
    scores.none = 1;
    return scores;
  }
  const [, index, middle, ring, pinky] = fingerExtension(hand, world);
  const gap = pinchGap(hand, world);
  const limit = pinching ? PINCH_EXIT : PINCH_ENTER;
  const close = 1 - smoothstep(gap, limit * 0.8, limit * 1.15);
  scores.fist = Math.min(1 - index, 1 - middle, 1 - ring, 1 - pinky);
  scores.pinch = close * (1 - scores.fist);
  scores.open = Math.min(index, middle, ring, pinky) * (1 - close);
  scores.point = Math.min(index, 1 - middle, 1 - ring, 1 - pinky) * (1 - close);
  scores.none = Math.max(0, 1 - Math.max(scores.fist, scores.pinch, scores.open, scores.point));
  return scores;
}

/** Con menos apoyo que esto, la mano no hace ninguna pose clara. */
const CLEAR = 0.5;

/** La pose de un solo cuadro, por geometría (sin memoria: la estable la da `PoseEstimator`). */
export function classifyPose(hand: HandLandmarks, world?: HandLandmarks): Pose {
  const scores = geometricScores(hand, world);
  let best: Pose = "none";
  for (const pose of POSES) if (scores[pose] > scores[best]) best = pose;
  return scores[best] >= CLEAR ? best : "none";
}

export interface PersonalSample {
  pose: Pose;
  vector: number[];
}

/** Muestras que se guardan por pose (las más nuevas reemplazan a las más viejas). */
export const SAMPLES_PER_POSE = 24;
/** Vecinos que votan. */
const NEIGHBOURS = 5;
/** Más lejos que esto del vecino más cercano, la mano no se parece a nada aprendido. */
const UNKNOWN_DISTANCE = 1.1;

function distance(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2;
  return Math.sqrt(sum);
}

/**
 * Modelo personal: guarda muestras de la mano de la persona haciendo cada pose y clasifica
 * una mano nueva por sus vecinos más cercanos (k-NN con voto por cercanía). Aprende con
 * pocas muestras, en el dispositivo, y se puede guardar como JSON.
 */
export class PersonalModel {
  private samples: PersonalSample[] = [];

  constructor(samples: readonly PersonalSample[] = []) {
    samples.forEach((sample) => this.add(sample.pose, sample.vector));
  }

  get size(): number {
    return this.samples.length;
  }

  /** Poses con muestras suficientes para opinar. */
  get trained(): boolean {
    const poses = new Set(this.samples.map((sample) => sample.pose));
    return poses.size >= 2 && this.samples.length >= 8;
  }

  count(pose: Pose): number {
    return this.samples.filter((sample) => sample.pose === pose).length;
  }

  add(pose: Pose, vector: readonly number[]): void {
    if (vector.some((value) => !Number.isFinite(value))) return;
    const same = this.samples.filter((sample) => sample.pose === pose);
    if (same.length >= SAMPLES_PER_POSE) {
      const oldest = this.samples.indexOf(same[0] as PersonalSample);
      this.samples.splice(oldest, 1);
    }
    this.samples.push({ pose, vector: [...vector] });
  }

  clear(): void {
    this.samples = [];
  }

  /** Puntajes por pose (suman 1), o `null` si no aprendió lo suficiente o no se parece a nada. */
  classify(vector: readonly number[]): PoseScores | null {
    if (!this.trained) return null;
    const nearest = this.samples
      .map((sample) => ({ pose: sample.pose, d: distance(sample.vector, vector) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, NEIGHBOURS);
    if ((nearest[0]?.d ?? Infinity) > UNKNOWN_DISTANCE) return null;
    const scores = zero();
    let total = 0;
    for (const { pose, d } of nearest) {
      const weight = 1 / (0.05 + d);
      scores[pose] += weight;
      total += weight;
    }
    for (const pose of POSES) scores[pose] /= total;
    return scores;
  }

  toJSON(): PersonalSample[] {
    return this.samples.map(({ pose, vector }) => ({
      pose,
      vector: vector.map((value) => Math.round(value * 1000) / 1000),
    }));
  }

  static fromJSON(value: unknown): PersonalModel {
    const model = new PersonalModel();
    if (!Array.isArray(value)) return model;
    for (const item of value as unknown[]) {
      if (!item || typeof item !== "object") continue;
      const { pose, vector } = item as Partial<PersonalSample>;
      if (!POSES.includes(pose as Pose) || !Array.isArray(vector)) continue;
      if (!vector.every((n) => typeof n === "number")) continue;
      model.add(pose as Pose, vector);
    }
    return model;
  }
}

export interface EstimatorOptions {
  /** Cuánto pesa el cuadro nuevo en el suavizado (0–1). */
  smoothing?: number;
  /** Ventaja que tiene que sacar otra pose para reemplazar a la actual. */
  margin?: number;
  model?: PersonalModel | null;
}

/**
 * Pesos de cada fuente. La red desempata cuando la geometría duda; lo aprendido de la propia
 * persona pesa más cuanto más seguro está (puede corregir a la geometría: hay quien hace la
 * pinza de otra manera).
 */
const WEIGHT = { geometry: 1, network: 0.6, personal: 1.6 } as const;

/**
 * Pose estable de una mano a lo largo del tiempo. `update()` recibe un cuadro y devuelve la
 * pose; `scores` deja ver cuánto apoya cada fuente (sirve para depurar y para los tests).
 */
export class PoseEstimator {
  private readonly smoothing: number;
  private readonly margin: number;
  private model: PersonalModel | null;
  private smooth: PoseScores | null = null;
  private current: Pose = "none";

  constructor(options: EstimatorOptions = {}) {
    this.smoothing = options.smoothing ?? 0.5;
    this.margin = options.margin ?? 0.12;
    this.model = options.model ?? null;
  }

  get pose(): Pose {
    return this.current;
  }

  get scores(): PoseScores {
    return this.smooth ? { ...this.smooth } : zero();
  }

  setModel(model: PersonalModel | null): void {
    this.model = model;
  }

  reset(): void {
    this.smooth = null;
    this.current = "none";
  }

  /** Puntajes de un cuadro, con las tres fuentes combinadas. */
  frameScores(hand: HandLandmarks, world?: HandLandmarks, gesture?: ModelGesture): PoseScores {
    const combined = geometricScores(hand, world, this.current === "pinch");
    let total: number = WEIGHT.geometry;
    for (const pose of POSES) combined[pose] *= WEIGHT.geometry;

    const mapped = gesture ? MODEL_POSE[gesture.name] : undefined;
    if (gesture && mapped) {
      // La red no conoce la pinza: si la geometría la ve clara, su opinión no cuenta.
      const weight = WEIGHT.network * gesture.score * (1 - combined.pinch);
      combined[mapped] += weight;
      total += weight;
    }
    const vector = this.model?.trained ? handEmbedding(hand, world) : null;
    const learned = vector ? this.model?.classify(vector) : null;
    if (learned) {
      const weight = WEIGHT.personal * Math.max(...POSES.map((pose) => learned[pose]));
      for (const pose of POSES) combined[pose] += learned[pose] * weight;
      total += weight;
    }
    for (const pose of POSES) combined[pose] /= total;
    return combined;
  }

  update(hand: HandLandmarks, world?: HandLandmarks, gesture?: ModelGesture): Pose {
    const frame = this.frameScores(hand, world, gesture);
    if (!this.smooth) this.smooth = frame;
    else {
      for (const pose of POSES) {
        this.smooth[pose] += (frame[pose] - this.smooth[pose]) * this.smoothing;
      }
    }
    let best: Pose = "none";
    for (const pose of POSES) if (this.smooth[pose] > this.smooth[best]) best = pose;
    if (best !== this.current && this.smooth[best] >= this.smooth[this.current] + this.margin) {
      this.current = best;
    }
    return this.current;
  }
}
