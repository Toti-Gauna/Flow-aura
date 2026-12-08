import { classifyPose, handSize, palmCenter, type HandLandmarks, type Pose } from "./pose";

export type Direction = "up" | "down" | "left" | "right";

/** Lo que la app hace con cada gesto reconocido. */
export type GestureEvent =
  | { type: "move"; direction: Direction }
  | { type: "select" }
  | { type: "back" }
  | { type: "section"; direction: "next" | "prev" };

export interface TrackerOptions {
  /** Recorrido mínimo del deslizamiento, en fracción de la imagen. */
  swipeDistance?: number;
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
}

export interface TrackerState {
  hands: number;
  pose: Pose;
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
 * Convierte cuadros de manos en gestos. Pensado para la cámara frontal: la imagen llega sin
 * espejar, así que mover la mano hacia la derecha de quien la mueve achica la x.
 *
 * - Una mano abierta que se desliza rápido mueve el foco (las cuatro direcciones).
 * - Dos manos abiertas que se deslizan a los costados cambian de sección.
 * - Pinza (pulgar con índice): seleccionar. Hay que soltarla para volver a seleccionar.
 * - Puño sostenido: volver.
 */
export class GestureTracker {
  private readonly swipeDistance: number;
  private readonly swipeWindowMs: number;
  private readonly cooldownMs: number;
  private readonly returnMs: number;
  private readonly stableFrames: number;
  private readonly fistHoldMs: number;

  private samples: Sample[] = [];
  private mode: 1 | 2 | 0 = 0;
  private lastSwipe: { t: number; direction: Direction } | null = null;
  private candidate: Pose = "none";
  private candidateFrames = 0;
  private stable: Pose = "none";
  private pinchFired = false;
  private fistSince: number | null = null;
  private fistFired = false;
  private hands = 0;

  constructor(options: TrackerOptions = {}) {
    this.swipeDistance = options.swipeDistance ?? 0.14;
    this.swipeWindowMs = options.swipeWindowMs ?? 320;
    this.cooldownMs = options.cooldownMs ?? 380;
    this.returnMs = options.returnMs ?? 700;
    this.stableFrames = options.stableFrames ?? 3;
    this.fistHoldMs = options.fistHoldMs ?? 450;
  }

  get state(): TrackerState {
    return { hands: this.hands, pose: this.stable };
  }

  reset(): void {
    this.samples = [];
    this.mode = 0;
    this.candidate = "none";
    this.candidateFrames = 0;
    this.stable = "none";
    this.pinchFired = false;
    this.fistSince = null;
    this.fistFired = false;
  }

  /** Procesa un cuadro (`t` en ms) y devuelve los gestos que completó. */
  update(hands: readonly HandLandmarks[], t: number): GestureEvent[] {
    this.hands = hands.length;
    if (hands.length === 0) {
      this.reset();
      return [];
    }
    // La mano principal es la más cercana a la cámara (la más grande en la imagen).
    const sorted = [...hands].sort((a, b) => handSize(b) - handSize(a));
    const primary = sorted[0] as HandLandmarks;
    const poses = sorted.slice(0, 2).map(classifyPose);
    const events: GestureEvent[] = [];

    this.trackPose(poses[0] ?? "none");
    events.push(...this.poseEvents(t));

    const twoOpen = poses.length === 2 && poses.every((pose) => pose === "open");
    const mode: 1 | 2 | 0 = twoOpen ? 2 : this.stable === "open" ? 1 : 0;
    if (mode !== this.mode) {
      this.samples = [];
      this.mode = mode;
    }
    if (mode === 0) return events;

    const centers = (mode === 2 ? sorted.slice(0, 2) : [primary]).map(palmCenter);
    const x = centers.reduce((sum, c) => sum + c.x, 0) / centers.length;
    const y = centers.reduce((sum, c) => sum + c.y, 0) / centers.length;
    this.samples.push({ t, x, y });
    while ((this.samples[0]?.t ?? t) < t - this.swipeWindowMs) this.samples.shift();

    const swipe = this.detectSwipe(t);
    if (swipe) {
      if (mode === 2) {
        if (swipe === "left" || swipe === "right") {
          events.push({ type: "section", direction: swipe === "right" ? "next" : "prev" });
        }
      } else {
        events.push({ type: "move", direction: swipe });
      }
    }
    return events;
  }

  private trackPose(pose: Pose): void {
    if (pose === this.candidate) this.candidateFrames++;
    else {
      this.candidate = pose;
      this.candidateFrames = 1;
    }
    if (this.candidateFrames >= this.stableFrames) this.stable = pose;
  }

  private poseEvents(t: number): GestureEvent[] {
    const events: GestureEvent[] = [];
    if (this.stable === "pinch") {
      if (!this.pinchFired) events.push({ type: "select" });
      this.pinchFired = true;
    } else this.pinchFired = false;

    if (this.stable === "fist") {
      this.fistSince ??= t;
      if (!this.fistFired && t - this.fistSince >= this.fistHoldMs) {
        events.push({ type: "back" });
        this.fistFired = true;
      }
    } else {
      this.fistSince = null;
      this.fistFired = false;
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
    let direction: Direction | null = null;
    if (Math.abs(dx) >= this.swipeDistance && Math.abs(dx) > Math.abs(dy) * 1.4) {
      direction = dx > 0 ? "right" : "left";
    } else if (Math.abs(dy) >= this.swipeDistance && Math.abs(dy) > Math.abs(dx) * 1.4) {
      direction = dy > 0 ? "down" : "up";
    }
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
