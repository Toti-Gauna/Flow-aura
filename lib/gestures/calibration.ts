import {
  classifyPose,
  geometricScores,
  PersonalModel,
  PoseEstimator,
  type ModelGesture,
} from "./classifier";
import { handEmbedding, nearFrameEdge, pinchGap } from "./features";
import { handSize, palmCenter, type HandLandmarks, type Point, type Pose } from "./pose";
import { pitchOf, type TiltDirection } from "./tilt";
import {
  DEFAULT_THRESHOLDS,
  FIST_HOLD_MS,
  MOVING_POSES,
  toCameraSpace,
  type Direction,
  type SwipeThresholds,
} from "./tracker";

/**
 * Calibración guiada: la persona prueba cada gesto (mostrar la mano, deslizar a los
 * costados, inclinar la mano para bajar y subir, pinza, puño y dos manos) y se mide su
 * movimiento natural. Los umbrales quedan en una fracción de lo medido: a quien mueve poco
 * la mano le alcanza con poco, y a quien la mueve mucho no le saltan gestos de más.
 */

export type CalibrationStep =
  "hand" | "right" | "left" | "tilt-down" | "tilt-up" | "pinch" | "fist" | "sections";

export const CALIBRATION_STEPS: readonly CalibrationStep[] = [
  "hand",
  "right",
  "left",
  "tilt-down",
  "tilt-up",
  "pinch",
  "fist",
  "sections",
];

/** Qué fracción del recorrido medido alcanza para disparar un deslizamiento. */
export const CALIBRATION_SHARE = 0.55;
/** Qué fracción de la inclinación medida alcanza para bajar o subir. */
export const CALIBRATION_TILT_SHARE = 0.6;

/**
 * Límites de los umbrales calibrados: deslizamientos en unidades del lado corto de la
 * imagen, inclinación en grados.
 */
export const THRESHOLD_LIMITS: Record<keyof SwipeThresholds, readonly [number, number]> = {
  swipeX: [0.05, 0.16],
  swipeY: [0.035, 0.11],
  tilt: [10, 30],
};

/** Recorrido mínimo para contar un deslizamiento de prueba. */
const MIN_RUN = { x: 0.045, y: 0.03 } as const;
/** La mano se detuvo: sin avanzar durante… (ms). */
const SETTLE_MS = 140;
/** Más lento que esto (desde que arrancó) no es un deslizamiento. */
const MAX_SWIPE_MS = 1200;
/** Mostrar la mano abierta durante… (ms). */
const SHOW_HAND_MS = 700;
/** Pinza sostenida durante… (ms). */
const PINCH_MS = 250;
/** Festejo entre pasos: los cuadros se ignoran (ms). */
export const CELEBRATE_MS = 900;

const clamp = (value: number, [min, max]: readonly [number, number]) =>
  Math.min(max, Math.max(min, value));

function average(values: readonly (number | undefined)[]): number | null {
  const present = values.filter((value): value is number => value !== undefined);
  return present.length > 0
    ? present.reduce((sum, value) => sum + value, 0) / present.length
    : null;
}

/**
 * Umbrales a partir de los recorridos y las inclinaciones medidos (lo que no se midió queda
 * por defecto).
 */
export function thresholdsFrom(
  amplitudes: Partial<Record<Direction, number>>,
  tilts: Partial<Record<TiltDirection, number>> = {},
): SwipeThresholds {
  const x = average([amplitudes.left, amplitudes.right]);
  const y = average([amplitudes.up, amplitudes.down]);
  const tilt = average([tilts.down, tilts.up]);
  return {
    swipeX:
      x === null
        ? DEFAULT_THRESHOLDS.swipeX
        : clamp(x * CALIBRATION_SHARE, THRESHOLD_LIMITS.swipeX),
    swipeY:
      y === null
        ? DEFAULT_THRESHOLDS.swipeY
        : clamp(y * CALIBRATION_SHARE, THRESHOLD_LIMITS.swipeY),
    tilt:
      tilt === null
        ? DEFAULT_THRESHOLDS.tilt
        : clamp(tilt * CALIBRATION_TILT_SHARE, THRESHOLD_LIMITS.tilt),
  };
}

/** Valor que crece en la dirección pedida (la imagen llega sin espejar). */
function along(point: Point, direction: Direction): number {
  switch (direction) {
    case "right":
      return -point.x;
    case "left":
      return point.x;
    case "down":
      return point.y;
    case "up":
      return -point.y;
  }
}

function across(point: Point, direction: Direction): number {
  return direction === "left" || direction === "right" ? point.y : point.x;
}

/**
 * Mide un deslizamiento de prueba en una dirección: el tramo más largo que recorre la mano
 * en ese sentido hasta frenar o volver. Devuelve el recorrido cuando termina.
 */
export class SwipeMeter {
  private start: { t: number; value: number; cross: number } | null = null;
  private peak = { run: 0, t: 0, cross: 0 };

  constructor(private readonly direction: Direction) {}

  reset(): void {
    this.start = null;
    this.peak = { run: 0, t: 0, cross: 0 };
  }

  update(point: Point, t: number): number | null {
    const value = along(point, this.direction);
    const cross = across(point, this.direction);
    if (!this.start || value < this.start.value || t - this.start.t > MAX_SWIPE_MS) {
      // Arranca de nuevo desde el punto más "atrás" (o si fue demasiado lento).
      this.start = { t, value, cross };
      this.peak = { run: 0, t, cross: 0 };
      return null;
    }
    const run = value - this.start.value;
    if (run > this.peak.run) {
      this.peak = { run, t, cross: Math.abs(cross - this.start.cross) };
    }
    const horizontal = this.direction === "left" || this.direction === "right";
    const min = horizontal ? MIN_RUN.x : MIN_RUN.y;
    const stopped = t - this.peak.t >= SETTLE_MS;
    const returning = run < this.peak.run - min * 0.5;
    if (this.peak.run >= min && (stopped || returning)) {
      const { run: amplitude, cross: drift } = this.peak;
      this.reset();
      // Mayormente en la dirección pedida (no en diagonal).
      return drift <= amplitude ? amplitude : null;
    }
    return null;
  }
}

/** Inclinación mínima para contar una de prueba (grados). */
export const MIN_TILT = 9;
/** Inclinación sostenida en su punto más alto durante… (ms). */
const TILT_SETTLE_MS = 260;
const TILT_WARMUP = 6;

/**
 * Mide una inclinación de prueba hacia abajo o hacia arriba: aprende la posición del medio
 * (los primeros cuadros con la mano) y devuelve cuánto se inclinó cuando la mano se detiene
 * o vuelve.
 */
export class TiltMeter {
  private warmup: number[] = [];
  private neutral: number | null = null;
  private smooth: number | null = null;
  private peak = { value: 0, t: 0 };

  constructor(private readonly direction: TiltDirection) {}

  /** Inclinación actual desde la posición del medio (grados; positivo = puntas abajo). */
  get delta(): number {
    return this.neutral === null || this.smooth === null ? 0 : this.smooth - this.neutral;
  }

  reset(): void {
    this.warmup = [];
    this.neutral = null;
    this.smooth = null;
    this.peak = { value: 0, t: 0 };
  }

  update(pitch: number | null, t: number): number | null {
    if (pitch === null) {
      this.reset();
      return null;
    }
    this.smooth = this.smooth === null ? pitch : this.smooth + (pitch - this.smooth) * 0.5;
    if (this.neutral === null) {
      this.warmup.push(this.smooth);
      if (this.warmup.length >= TILT_WARMUP) {
        const sorted = [...this.warmup].sort((a, b) => a - b);
        this.neutral = sorted[Math.floor(sorted.length / 2)] ?? this.smooth;
      }
      return null;
    }
    const raw = this.smooth - this.neutral;
    const value = this.direction === "down" ? raw : -raw;
    // Sube de a poco al estabilizarse (el suavizado): eso no reinicia la espera.
    if (value > this.peak.value + 0.5) this.peak = { value, t };
    else if (value > this.peak.value) this.peak = { value, t: this.peak.t };
    const returning = value < this.peak.value - MIN_TILT * 0.5;
    const settled = t - this.peak.t >= TILT_SETTLE_MS;
    if (this.peak.value >= MIN_TILT && (returning || settled)) {
      const amplitude = this.peak.value;
      this.peak = { value: 0, t };
      return amplitude;
    }
    return null;
  }
}

export interface CalibrationView {
  step: CalibrationStep | "done";
  index: number;
  total: number;
  /** Avance del paso actual (pasos que se sostienen: mano, puño). */
  progress: number;
  /** Paso recién completado (mientras dura el festejo). */
  celebrating: CalibrationStep | null;
  hands: number;
  pose: Pose;
  /** Pasos de inclinar: cuánto está inclinada la mano ahora (grados; positivo = abajo). */
  tilt: number;
}

/** Sesión de calibración: recibe los cuadros de la cámara y avanza paso a paso. */
export class CalibrationSession {
  private index = 0;
  private readonly amplitudes: Partial<Record<Direction, number>> = {};
  private readonly tilts: Partial<Record<TiltDirection, number>> = {};
  private tiltMeter: TiltMeter | null = null;
  private readonly estimator = new PoseEstimator();
  /** Muestras de la mano de la persona haciendo cada pose: el modelo personal. */
  private readonly model = new PersonalModel();
  private frames = 0;
  /** Separación pulgar–índice con la mano abierta de esta persona (en tamaños de mano). */
  private openGap: number | null = null;
  private meters: SwipeMeter[] = [];
  private holdSince: number | null = null;
  private holdAnchor: Point | null = null;
  private progress = 0;
  private celebrating: { step: CalibrationStep; until: number } | null = null;
  private hands = 0;

  constructor(private readonly fistHoldMs = FIST_HOLD_MS) {
    this.prepare();
  }

  get step(): CalibrationStep | "done" {
    return CALIBRATION_STEPS[this.index] ?? "done";
  }

  get done(): boolean {
    return this.step === "done";
  }

  /** Recorridos medidos hasta ahora. */
  get measured(): Partial<Record<Direction, number>> {
    return { ...this.amplitudes };
  }

  /** Inclinaciones medidas hasta ahora (grados). */
  get measuredTilt(): Partial<Record<TiltDirection, number>> {
    return { ...this.tilts };
  }

  /** Lo que aprendió de la mano de la persona (para clasificar sus poses después). */
  get learned(): PersonalModel {
    return this.model;
  }

  get result(): SwipeThresholds {
    return thresholdsFrom(this.amplitudes, this.tilts);
  }

  view(t = Number.POSITIVE_INFINITY): CalibrationView {
    return {
      step: this.step,
      index: Math.min(this.index, CALIBRATION_STEPS.length - 1),
      total: CALIBRATION_STEPS.length,
      progress: this.progress,
      celebrating: this.celebrating && t < this.celebrating.until ? this.celebrating.step : null,
      hands: this.hands,
      pose: this.estimator.pose,
      tilt: this.tiltMeter?.delta ?? 0,
    };
  }

  /** Saltea el paso actual (sin medirlo). */
  skip(): void {
    if (this.done) return;
    this.celebrating = null;
    this.index++;
    this.prepare();
  }

  /**
   * Procesa un cuadro (`world`: los puntos 3D de cada mano, en el mismo orden). Devuelve el
   * paso que se completó en este cuadro, si hubo uno.
   */
  update(
    hands: readonly HandLandmarks[],
    t: number,
    aspect = 1,
    world?: readonly HandLandmarks[],
    gestures?: readonly (ModelGesture | undefined)[],
  ): CalibrationStep | null {
    this.hands = hands.length;
    if (this.done) return null;
    if (this.celebrating) {
      if (t < this.celebrating.until) return null;
      this.celebrating = null;
    }
    if (hands.length === 0) {
      this.estimator.reset();
      this.meters.forEach((meter) => meter.reset());
      this.holdSince = null;
      this.progress = 0;
      this.tiltMeter?.reset();
      return null;
    }
    const sizes = hands.map(handSize);
    const order = hands.map((_, i) => i).sort((a, b) => (sizes[b] ?? 0) - (sizes[a] ?? 0));
    const sorted = order.map((i) => hands[i] as HandLandmarks);
    const primary = sorted[0] as HandLandmarks;
    const primaryWorld = world?.[order[0] ?? 0];
    const pose = this.estimator.update(primary, primaryWorld, gestures?.[order[0] ?? 0]);
    const palm = toCameraSpace(palmCenter(primary), aspect);
    const step = this.step as CalibrationStep;
    // En los pasos de pinza y puño la consigna dice qué pose es: alcanza con que la mano se
    // le parezca, aunque esta persona la haga distinto de lo que espera la geometría. Eso es
    // lo que aprende el modelo personal.
    const gap = pinchGap(primary, primaryWorld);
    if (step === "hand" && pose === "open") {
      this.openGap = this.openGap === null ? gap : this.openGap + (gap - this.openGap) * 0.2;
    }
    const pinching =
      pose === "pinch" || (pose !== "fist" && gap < Math.min(0.6, (this.openGap ?? 0.9) * 0.6));
    const closed = pose === "fist" || geometricScores(primary, primaryWorld).fist > 0.4;
    const shown: Pose =
      step === "pinch" && pinching ? "pinch" : step === "fist" && closed ? "fist" : pose;
    this.learn(step, shown, primary, primaryWorld);

    let complete = false;
    switch (step) {
      case "hand":
        complete = this.hold(pose === "open", palm, t, SHOW_HAND_MS, 0.08);
        break;
      case "pinch":
        complete = this.hold(pinching, palm, t, PINCH_MS, 0.1);
        break;
      case "fist":
        complete = this.hold(closed, palm, t, this.fistHoldMs, 0.05);
        break;
      case "tilt-down":
      case "tilt-up": {
        const pitch = pitchOf(primary, primaryWorld, aspect);
        // Con el puño o la pinza no se mide (la pose cambia el ángulo de los nudillos).
        const amplitude = this.tiltMeter?.update(MOVING_POSES.has(pose) ? pitch : null, t);
        if (amplitude !== null && amplitude !== undefined) {
          this.tilts[step === "tilt-down" ? "down" : "up"] = amplitude;
          complete = true;
        }
        break;
      }
      case "sections": {
        const pair = sorted.slice(0, 2);
        if (pair.length < 2 || !pair.every((hand) => classifyPose(hand) === "open")) {
          this.meters.forEach((meter) => meter.reset());
          break;
        }
        const centers = pair.map((hand) => toCameraSpace(palmCenter(hand), aspect));
        const middle = {
          x: centers.reduce((sum, c) => sum + c.x, 0) / centers.length,
          y: centers.reduce((sum, c) => sum + c.y, 0) / centers.length,
        };
        // Cualquiera de los dos costados sirve.
        complete = this.meters.map((meter) => meter.update(middle, t)).some((run) => run !== null);
        break;
      }
      default: {
        if (!MOVING_POSES.has(pose)) {
          this.meters.forEach((meter) => meter.reset());
          break;
        }
        const amplitude = this.meters[0]?.update(palm, t) ?? null;
        if (amplitude !== null) {
          this.amplitudes[step] = amplitude;
          complete = true;
        }
      }
    }
    if (!complete) return null;
    this.celebrating = { step, until: t + CELEBRATE_MS };
    this.index++;
    this.prepare();
    return step;
  }

  /**
   * Guarda una muestra de la mano cada pocos cuadros, etiquetada con la pose que pide el paso
   * (cuando la mano ya la está haciendo): así el modelo personal aprende cómo hace cada pose
   * esta persona, con su mano y su cámara.
   */
  private learn(
    step: CalibrationStep,
    pose: Pose,
    hand: HandLandmarks,
    world?: HandLandmarks,
  ): void {
    if (++this.frames % 3 !== 0 || nearFrameEdge(hand)) return;
    const wanted: Pose | null =
      step === "hand" || step === "right" || step === "left"
        ? "open"
        : step === "pinch"
          ? "pinch"
          : step === "fist"
            ? "fist"
            : null;
    // En los deslizamientos también vale el índice: se aprende lo que la persona usa.
    const label = wanted === "open" && pose === "point" ? "point" : wanted;
    if (!label || pose !== label) return;
    const vector = handEmbedding(hand, world);
    if (vector) this.model.add(label, vector);
  }

  /** Pose sostenida (y quieta) durante `ms`; actualiza el avance. */
  private hold(active: boolean, palm: Point, t: number, ms: number, drift: number): boolean {
    if (!active) {
      this.holdSince = null;
      this.progress = 0;
      return false;
    }
    if (
      this.holdSince === null ||
      !this.holdAnchor ||
      Math.hypot(palm.x - this.holdAnchor.x, palm.y - this.holdAnchor.y) > drift
    ) {
      this.holdSince = t;
      this.holdAnchor = palm;
    }
    this.progress = Math.min(1, (t - this.holdSince) / ms);
    return this.progress >= 1;
  }

  private prepare(): void {
    const step = this.step;
    this.holdSince = null;
    this.holdAnchor = null;
    this.progress = 0;
    this.estimator.reset();
    this.tiltMeter =
      step === "tilt-down"
        ? new TiltMeter("down")
        : step === "tilt-up"
          ? new TiltMeter("up")
          : null;
    this.meters =
      step === "right" || step === "left"
        ? [new SwipeMeter(step)]
        : step === "sections"
          ? [new SwipeMeter("right"), new SwipeMeter("left")]
          : [];
  }
}
