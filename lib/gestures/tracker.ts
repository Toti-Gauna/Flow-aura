import { classifyPose, PoseEstimator, type ModelGesture, type PersonalModel } from "./classifier";
import { handSize, palmCenter, type HandLandmarks, type Point, type Pose } from "./pose";
import { DEFAULT_TILT, pitchOf, TiltDetector } from "./tilt";

export type Direction = "up" | "down" | "left" | "right";

/** Lo que la app hace con cada gesto reconocido. */
export type GestureEvent =
  | { type: "move"; direction: Direction }
  | { type: "select" }
  | { type: "back" }
  | { type: "section"; direction: "next" | "prev" };

/**
 * Umbrales de los gestos, que ajusta la calibración. Los deslizamientos se miden en
 * unidades del lado corto de la imagen (así el mismo gesto mide lo mismo con la cámara
 * horizontal o vertical); la inclinación, en grados.
 */
export interface SwipeThresholds {
  /** Izquierda/derecha. */
  swipeX: number;
  /** Arriba/abajo deslizando: menor, porque subir y bajar la mano cuesta más. */
  swipeY: number;
  /** Arriba/abajo inclinando la mano (grados desde la posición del medio). */
  tilt: number;
}

export const DEFAULT_THRESHOLDS: SwipeThresholds = {
  swipeX: 0.11,
  swipeY: 0.065,
  tilt: DEFAULT_TILT,
};

/**
 * Cómo se usan las manos. `focus`: los gestos mueven el foco de un elemento al otro.
 * `pointer`: la mano mueve un puntero por la pantalla, la pinza hace clic e inclinar la
 * mano desplaza la página (no hay deslizamientos de una mano).
 */
export type GestureMode = "focus" | "pointer";

/** Tiempo con el puño cerrado y quieto para volver (ms). */
export const FIST_HOLD_MS = 1000;

export interface TrackerOptions extends Partial<SwipeThresholds> {
  /** Ventana de tiempo del deslizamiento (ms): más lento que esto no cuenta. */
  swipeWindowMs?: number;
  /** Pausa después de un deslizamiento (ms). */
  cooldownMs?: number;
  /** Tiempo que se ignora el sentido contrario (la mano que vuelve a su lugar). */
  returnMs?: number;
  /** Cuadros seguidos con la misma pose para tomarla como estable. */
  stableFrames?: number;
  /** Tiempo con el puño cerrado para volver (ms). */
  fistHoldMs?: number;
  mode?: GestureMode;
  /** Modelo personal de poses (lo aprendido en el tutorial). */
  model?: PersonalModel | null;
}

export interface TrackerState {
  hands: number;
  pose: Pose;
  /** Avance (0–1) del puño sostenido hacia "volver". */
  hold: number;
  /** Inclinación de la mano pasada del umbral, de -1 (arriba) a 1 (abajo). */
  tilt: number;
}

interface Sample {
  t: number;
  x: number;
  y: number;
}

const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

/**
 * Poses con las que la mano desliza el foco: abierta, señalando con el índice o a medio
 * abrir (la mano relajada). Pinza y puño no mueven: son las que seleccionan y vuelven.
 */
export const MOVING_POSES: ReadonlySet<Pose> = new Set<Pose>(["open", "point", "none"]);

/** El puño se puede mover un poco (temblor), pero no tanto como un deslizamiento. */
const FIST_DRIFT = 0.05;
/** Cuánto tiene que dominar un eje sobre el otro para tomar la dirección. */
const DOMINANCE = 1.25;
/**
 * Más rápido que esto (unidades del lado corto por segundo) la mano se está deslizando, no
 * inclinando: la inclinación no cuenta (así un deslizamiento no se cuenta dos veces).
 */
const STILL_SPEED = 0.25;
/** Más rápido que esto la mano cambió de lugar: la posición del medio de la inclinación la sigue. */
const TRAVEL_SPEED = 0.45;
/** Tramo con el que se mide la velocidad de la palma (ms). */
const SPEED_WINDOW_MS = 120;

/**
 * Lleva un punto de la imagen (0–1 en cada eje) a unidades del lado corto: con la cámara
 * vertical de un celular (más alta que ancha), el mismo movimiento físico recorre una
 * fracción menor de la altura que del ancho.
 */
export function toCameraSpace(point: Point, aspect: number): Point {
  const ratio = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  return ratio >= 1 ? { x: point.x * ratio, y: point.y } : { x: point.x, y: point.y / ratio };
}

/** Pose estable: la misma durante varios cuadros seguidos (filtra el parpadeo del modelo). */
export class PoseFilter {
  private candidate: Pose = "none";
  private frames = 0;
  private current: Pose = "none";

  constructor(private readonly stableFrames = 3) {}

  get pose(): Pose {
    return this.current;
  }

  update(pose: Pose): Pose {
    if (pose === this.candidate) this.frames++;
    else {
      this.candidate = pose;
      this.frames = 1;
    }
    if (this.frames >= this.stableFrames) this.current = pose;
    return this.current;
  }

  reset(): void {
    this.candidate = "none";
    this.frames = 0;
    this.current = "none";
  }
}

/**
 * Convierte cuadros de manos en gestos. Pensado para la cámara frontal: la imagen llega sin
 * espejar, así que mover la mano hacia la derecha de quien la mueve achica la x.
 *
 * - Una mano (abierta, con el índice o relajada) que se desliza rápido mueve el foco en las
 *   cuatro direcciones; arriba y abajo piden menos recorrido.
 * - Inclinar esa mano (bajar o subir las puntas de los dedos) baja o sube; si se queda
 *   inclinada, sigue (lib/gestures/tilt.ts).
 * - Dos manos abiertas que se deslizan a los costados cambian de sección.
 * - Pinza (pulgar con índice): seleccionar. Hay que soltarla para volver a seleccionar.
 * - Puño cerrado y quieto durante un segundo: volver (con el avance a la vista).
 */
export class GestureTracker {
  private thresholds: SwipeThresholds;
  private readonly swipeWindowMs: number;
  private readonly cooldownMs: number;
  private readonly returnMs: number;
  private readonly fistHoldMs: number;
  private readonly estimator: PoseEstimator;
  private readonly tilt: TiltDetector;
  private mode: GestureMode;

  private samples: Sample[] = [];
  /** Manos que deslizan ahora: una (que mueve), dos (secciones) o ninguna. */
  private group: 1 | 2 | 0 = 0;
  private lastSwipe: { t: number; direction: Direction } | null = null;
  private pinchFired = false;
  private fist: { since: number; anchor: Point } | null = null;
  private fistFired = false;
  private hold = 0;
  private hands = 0;

  constructor(options: TrackerOptions = {}) {
    this.thresholds = {
      swipeX: options.swipeX ?? DEFAULT_THRESHOLDS.swipeX,
      swipeY: options.swipeY ?? DEFAULT_THRESHOLDS.swipeY,
      tilt: options.tilt ?? DEFAULT_THRESHOLDS.tilt,
    };
    this.tilt = new TiltDetector({ threshold: this.thresholds.tilt });
    this.mode = options.mode ?? "focus";
    this.swipeWindowMs = options.swipeWindowMs ?? 360;
    this.cooldownMs = options.cooldownMs ?? 380;
    this.returnMs = options.returnMs ?? 700;
    this.fistHoldMs = options.fistHoldMs ?? FIST_HOLD_MS;
    this.estimator = new PoseEstimator({ model: options.model });
  }

  get state(): TrackerState {
    return {
      hands: this.hands,
      pose: this.estimator.pose,
      hold: this.hold,
      tilt: this.mode === "pointer" ? 0 : this.tilt.level,
    };
  }

  get gestureMode(): GestureMode {
    return this.mode;
  }

  setMode(mode: GestureMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.samples = [];
    this.tilt.release();
  }

  /** Umbrales actuales (los de la calibración, si hay). */
  get swipe(): SwipeThresholds {
    return { ...this.thresholds };
  }

  /** Cambia (o quita) el modelo personal de poses. */
  setModel(model: PersonalModel | null): void {
    this.estimator.setModel(model);
  }

  configure(thresholds: Partial<SwipeThresholds>): void {
    this.thresholds = { ...this.thresholds, ...thresholds };
    this.tilt.configure(this.thresholds.tilt);
  }

  reset(): void {
    this.samples = [];
    this.group = 0;
    this.tilt.reset();
    this.estimator.reset();
    this.pinchFired = false;
    this.fist = null;
    this.fistFired = false;
    this.hold = 0;
  }

  /**
   * Procesa un cuadro (`t` en ms) y devuelve los gestos que completó. `aspect` es ancho/alto
   * de la imagen de la cámara; `world`, los puntos 3D de cada mano (en el mismo orden), que
   * miden mejor la inclinación y los dedos; `gestures`, lo que dice la red de gestos de cada
   * mano (también en el mismo orden).
   */
  update(
    hands: readonly HandLandmarks[],
    t: number,
    aspect = 1,
    world?: readonly HandLandmarks[],
    gestures?: readonly (ModelGesture | undefined)[],
  ): GestureEvent[] {
    this.hands = hands.length;
    if (hands.length === 0) {
      this.reset();
      return [];
    }
    // La mano principal es la más cercana a la cámara (la más grande en la imagen).
    const sizes = hands.map(handSize);
    const order = hands.map((_, i) => i).sort((a, b) => (sizes[b] ?? 0) - (sizes[a] ?? 0));
    const sorted = order.map((i) => hands[i] as HandLandmarks);
    const primary = sorted[0] as HandLandmarks;
    const primaryWorld = world?.[order[0] ?? 0];
    const poses = sorted.slice(0, 2).map((hand, i) => classifyPose(hand, world?.[order[i] ?? 0]));
    const palm = toCameraSpace(palmCenter(primary), aspect);
    const events: GestureEvent[] = [];

    const pose = this.estimator.update(primary, primaryWorld, gestures?.[order[0] ?? 0]);
    events.push(...this.poseEvents(pose, palm, t));

    const twoOpen = poses.length === 2 && poses.every((item) => item === "open");
    const group: 1 | 2 | 0 = twoOpen ? 2 : MOVING_POSES.has(pose) ? 1 : 0;
    if (group !== this.group) {
      this.samples = [];
      this.group = group;
    }
    // En el modo puntero no se inclina: la página se arrastra con la pinza (PointerSession).
    const pitch = this.mode === "pointer" ? null : pitchOf(primary, primaryWorld, aspect);
    if (group === 0) {
      if (pitch !== null) this.tilt.update(pitch, t, false);
      return events;
    }

    const centers =
      group === 2
        ? sorted.slice(0, 2).map((hand) => toCameraSpace(palmCenter(hand), aspect))
        : [palm];
    const x = centers.reduce((sum, c) => sum + c.x, 0) / centers.length;
    const y = centers.reduce((sum, c) => sum + c.y, 0) / centers.length;
    this.samples.push({ t, x, y });
    while ((this.samples[0]?.t ?? t) < t - this.swipeWindowMs) this.samples.shift();

    // Inclinar: con una mano quieta (no deslizándose) y lejos de un deslizamiento reciente.
    const speed = this.speed(t);
    const still =
      group === 1 &&
      speed < STILL_SPEED &&
      !(this.lastSwipe && t - this.lastSwipe.t < this.cooldownMs);
    const tilted = pitch === null ? null : this.tilt.update(pitch, t, still, speed > TRAVEL_SPEED);
    if (tilted) events.push({ type: "move", direction: tilted });

    // En el modo puntero la mano mueve el puntero: solo dos manos deslizan (secciones).
    if (group === 1 && this.mode === "pointer") return events;
    const swipe = this.detectSwipe(t);
    if (swipe) {
      if (group === 2) {
        if (swipe === "left" || swipe === "right") {
          events.push({ type: "section", direction: swipe === "right" ? "next" : "prev" });
        }
      } else if (!(this.tilt.held && (swipe === "up" || swipe === "down"))) {
        // Con la mano inclinada, arriba y abajo ya los da la inclinación.
        events.push({ type: "move", direction: swipe });
        this.tilt.release();
      }
    }
    return events;
  }

  /** Velocidad de la palma en el último tramo (unidades del lado corto por segundo). */
  private speed(t: number): number {
    const last = this.samples[this.samples.length - 1];
    const first = this.samples.find((sample) => sample.t >= t - SPEED_WINDOW_MS);
    if (!first || !last || last.t - first.t < 1) return 0;
    return (Math.hypot(last.x - first.x, last.y - first.y) * 1000) / (last.t - first.t);
  }

  private poseEvents(pose: Pose, palm: Point, t: number): GestureEvent[] {
    const events: GestureEvent[] = [];
    if (pose === "pinch") {
      // En el modo puntero el clic lo decide PointerSession (toque corto, no arrastre).
      if (!this.pinchFired && this.mode === "focus") events.push({ type: "select" });
      this.pinchFired = true;
    } else this.pinchFired = false;

    if (pose !== "fist") {
      this.fist = null;
      this.fistFired = false;
      this.hold = 0;
      return events;
    }
    // Cerrar la mano al pasar no vuelve: el puño tiene que quedarse quieto un segundo.
    // Si se mueve, la cuenta empieza de nuevo desde ahí.
    if (
      !this.fist ||
      Math.hypot(palm.x - this.fist.anchor.x, palm.y - this.fist.anchor.y) > FIST_DRIFT
    ) {
      this.fist = { since: t, anchor: palm };
    }
    this.hold = this.fistFired ? 0 : Math.min(1, (t - this.fist.since) / this.fistHoldMs);
    if (!this.fistFired && this.hold >= 1) {
      events.push({ type: "back" });
      this.fistFired = true;
      this.hold = 0;
    }
    return events;
  }

  private detectSwipe(t: number): Direction | null {
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    if (!first || !last || first === last) return null;
    if (this.lastSwipe && t - this.lastSwipe.t < this.cooldownMs) return null;
    // Espejo: la x de la imagen crece hacia la izquierda de quien está frente a la cámara.
    const dx = first.x - last.x;
    const dy = last.y - first.y;
    // Cada eje relativo a su propio umbral: arriba/abajo piden menos recorrido.
    const rx = Math.abs(dx) / this.thresholds.swipeX;
    const ry = Math.abs(dy) / this.thresholds.swipeY;
    let direction: Direction | null = null;
    if (rx >= 1 && rx > ry * DOMINANCE) direction = dx > 0 ? "right" : "left";
    else if (ry >= 1 && ry > rx * DOMINANCE) direction = dy > 0 ? "down" : "up";
    if (!direction) return null;
    // La mano que vuelve a su lugar no cuenta como un gesto al revés.
    if (
      this.lastSwipe &&
      this.lastSwipe.direction === OPPOSITE[direction] &&
      t - this.lastSwipe.t < this.returnMs
    ) {
      this.samples = [last];
      return null;
    }
    this.lastSwipe = { t, direction };
    this.samples = [last];
    return direction;
  }
}
