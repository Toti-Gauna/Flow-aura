import {
  classifyPose,
  handSize,
  palmCenter,
  type HandLandmarks,
  type Point,
  type Pose,
} from "./pose";
import {
  DEFAULT_THRESHOLDS,
  FIST_HOLD_MS,
  MOVING_POSES,
  PoseFilter,
  toCameraSpace,
  type Direction,
  type SwipeThresholds,
} from "./tracker";

/**
 * Calibración guiada: la persona prueba cada gesto (mostrar la mano, deslizar en las cuatro
 * direcciones, pinza, puño y dos manos) y se mide su recorrido natural. Los umbrales de
 * deslizamiento quedan en una fracción de ese recorrido: a quien mueve poco la mano le
 * alcanza con poco, y a quien la mueve mucho no le saltan gestos de más.
 */

export type CalibrationStep =
  "hand" | "right" | "left" | "up" | "down" | "pinch" | "fist" | "sections";

export const CALIBRATION_STEPS: readonly CalibrationStep[] = [
  "hand",
  "right",
  "left",
  "up",
  "down",
  "pinch",
  "fist",
  "sections",
];

/** Qué fracción del recorrido medido alcanza para disparar un deslizamiento. */
export const CALIBRATION_SHARE = 0.55;

/** Límites de los umbrales calibrados (unidades del lado corto de la imagen). */
export const THRESHOLD_LIMITS: Record<keyof SwipeThresholds, readonly [number, number]> = {
  swipeX: [0.05, 0.16],
  swipeY: [0.035, 0.11],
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

/** Umbrales a partir de los recorridos medidos (los ejes sin medir quedan por defecto). */
export function thresholdsFrom(amplitudes: Partial<Record<Direction, number>>): SwipeThresholds {
  const x = average([amplitudes.left, amplitudes.right]);
  const y = average([amplitudes.up, amplitudes.down]);
  return {
    swipeX:
      x === null
        ? DEFAULT_THRESHOLDS.swipeX
        : clamp(x * CALIBRATION_SHARE, THRESHOLD_LIMITS.swipeX),
    swipeY:
      y === null
        ? DEFAULT_THRESHOLDS.swipeY
        : clamp(y * CALIBRATION_SHARE, THRESHOLD_LIMITS.swipeY),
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
}

/** Sesión de calibración: recibe los cuadros de la cámara y avanza paso a paso. */
export class CalibrationSession {
  private index = 0;
  private readonly amplitudes: Partial<Record<Direction, number>> = {};
  private readonly filter = new PoseFilter(3);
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

  get result(): SwipeThresholds {
    return thresholdsFrom(this.amplitudes);
  }

  view(t = Number.POSITIVE_INFINITY): CalibrationView {
    return {
      step: this.step,
      index: Math.min(this.index, CALIBRATION_STEPS.length - 1),
      total: CALIBRATION_STEPS.length,
      progress: this.progress,
      celebrating: this.celebrating && t < this.celebrating.until ? this.celebrating.step : null,
      hands: this.hands,
      pose: this.filter.pose,
    };
  }

  /** Saltea el paso actual (sin medirlo). */
  skip(): void {
    if (this.done) return;
    this.celebrating = null;
    this.index++;
    this.prepare();
  }

  /** Procesa un cuadro. Devuelve el paso que se completó en este cuadro, si hubo uno. */
  update(hands: readonly HandLandmarks[], t: number, aspect = 1): CalibrationStep | null {
    this.hands = hands.length;
    if (this.done) return null;
    if (this.celebrating) {
      if (t < this.celebrating.until) return null;
      this.celebrating = null;
    }
    if (hands.length === 0) {
      this.filter.reset();
      this.meters.forEach((meter) => meter.reset());
      this.holdSince = null;
      this.progress = 0;
      return null;
    }
    const sorted = [...hands].sort((a, b) => handSize(b) - handSize(a));
    const primary = sorted[0] as HandLandmarks;
    const pose = this.filter.update(classifyPose(primary));
    const palm = toCameraSpace(palmCenter(primary), aspect);
    const step = this.step as CalibrationStep;

    let complete = false;
    switch (step) {
      case "hand":
        complete = this.hold(pose === "open", palm, t, SHOW_HAND_MS, 0.08);
        break;
      case "pinch":
        complete = this.hold(pose === "pinch", palm, t, PINCH_MS, 0.1);
        break;
      case "fist":
        complete = this.hold(pose === "fist", palm, t, this.fistHoldMs, 0.05);
        break;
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
    this.filter.reset();
    this.meters =
      step === "right" || step === "left" || step === "up" || step === "down"
        ? [new SwipeMeter(step)]
        : step === "sections"
          ? [new SwipeMeter("right"), new SwipeMeter("left")]
          : [];
  }
}
