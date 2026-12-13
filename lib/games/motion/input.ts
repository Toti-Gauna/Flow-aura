/**
 * Kit de juegos con el sensor de movimiento: de los puntos de las manos (y la cara) a los
 * controles de un juego. Lógica pura (sin DOM ni cámara), probada con manos sintéticas.
 *
 * ── API (estable: los juegos dependen de estos nombres) ─────────────────────────────────
 *
 * Tipos
 * - `MotionControls`: lo que lee un juego en cada cuadro (el mismo objeto, mutado):
 *     `steer`  −1..1  volante / alabeo (derecha de la persona = positivo)
 *     `pitch`  −1..1  manos arriba = positivo
 *     `throttle` 0..1 manos hacia la cámara (empujar)
 *     `boost`  boolean  empuje sostenido (o Espacio/Shift con teclado)
 *     `lean`   −1..1  cuerpo/cabeza a los costados (o `steer` sin cara)
 *     `fists`  boolean  todas las manos visibles están cerradas
 *     `present` 0|1|2 manos a la vista
 *     `hands`  [MotionHand, MotionHand]  siempre dos; mirar `visible`
 *     `source` "camera" | "keyboard" | "pointer" | "none"
 * - `MotionHand`: `x`,`y` (0–1, pantalla ESPEJADA: x crece a la derecha de la persona, y
 *   hacia abajo), `vx`,`vy`,`speed` (pantallas por segundo), `size`, `pose`, `fist`, `open`,
 *   `visible`.
 *
 * Funciones puras (sin estado)
 * - `mirroredPalm(hand)`: centro de la palma espejado.
 * - `steerFromHands(hands, options?)`: dos manos como volante → `{ roll, pitch, throttle,
 *   present }`. Con una mano, su posición horizontal es el volante.
 * - `bodyLean(face)`: posición e inclinación de la cabeza → −1..1.
 *
 * Con estado
 * - `MotionInput`: `update(frame, face?)` con cada cuadro de la cámara y `tick(t)` en cada
 *   cuadro de pantalla; suaviza (One Euro), aprende el medio en el primer segundo
 *   (`calibrate()` lo reinicia), sostiene los valores si la mano se pierde unos cuadros y
 *   después vuelve al centro. `controls` es el resultado.
 * - `FallbackInput`: teclado (flechas/WASD, Espacio/Shift) y puntero (mouse/toque) con las
 *   mismas salidas, para jugar sin cámara.
 * - `mixControls(camera, fallback, out)`: la cámara y el teclado sumados.
 */
import {
  classifyPose,
  handSize,
  LANDMARK,
  OneEuroFilter,
  PoseEstimator,
  type HandLandmarks,
  type ModelGesture,
  type Point,
  type Pose,
} from "@/lib/gestures";

export type MotionSource = "camera" | "keyboard" | "pointer" | "none";

export interface MotionHand {
  /** Palma en la pantalla espejada (0–1): x a la derecha de la persona, y hacia abajo. */
  x: number;
  y: number;
  /** Velocidad de la palma, en pantallas por segundo. */
  vx: number;
  vy: number;
  speed: number;
  /** Tamaño de la mano en la imagen (muñeca → base del dedo medio). */
  size: number;
  pose: Pose;
  fist: boolean;
  open: boolean;
  visible: boolean;
}

export interface MotionControls {
  steer: number;
  pitch: number;
  throttle: number;
  boost: boolean;
  lean: number;
  fists: boolean;
  present: 0 | 1 | 2;
  /** Siempre dos: [izquierda, derecha] en pantalla. Mirar `visible`. */
  hands: [MotionHand, MotionHand];
  source: MotionSource;
  /** ms del último cuadro que los actualizó. */
  t: number;
}

/** Lo que hace falta de un cuadro de manos (lo cumple `HandFrame` de la cámara). */
export interface HandsInput {
  hands: readonly HandLandmarks[];
  world?: readonly HandLandmarks[];
  gestures?: readonly (ModelGesture | undefined)[];
  /** ms */
  t: number;
  /** Ancho/alto de la imagen de la cámara. */
  aspect?: number;
}

/** Lo que hace falta de la cara (lo cumple `FaceFrame`). */
export interface FaceInput {
  landmarks: readonly Point[];
  /** Grados: cabeza inclinada hacia un hombro. */
  roll: number;
}

export interface SteerResult {
  roll: number;
  pitch: number;
  throttle: number;
  present: 0 | 1 | 2;
}

export interface SteerOptions {
  /** Altura media de las manos en reposo (0–1). Por defecto, el centro. */
  neutralY?: number;
  /** Tamaño de las manos en reposo; sin él no se mide el empuje. */
  neutralSize?: number;
  aspect?: number;
}

/** Ángulo del volante (grados) que da el giro completo. */
export const WHEEL_FULL_DEG = 40;
/** Recorrido vertical (en alturas de imagen) que da el cabeceo completo. */
export const PITCH_RANGE = 0.16;
/** Con una mano: recorrido horizontal desde el centro que da el giro completo. */
export const ONE_HAND_RANGE = 0.28;
/** Cuánto tiene que crecer la mano (acercarse) para empezar y para completar el empuje. */
export const PUSH_FROM = 1.1;
export const PUSH_TO = 1.42;
/** Tiempo que se sostienen los controles si la mano se pierde (ms). */
export const HOLD_MS = 320;
/** Tiempo de aprendizaje del medio (ms). */
export const NEUTRAL_MS = 1000;
/** Recorrido de la cabeza (en anchos de imagen) que da la inclinación completa. */
export const LEAN_RANGE = 0.2;

const DEAD_ZONE = 0.07;
const BOOST_ON = 0.6;
const BOOST_OFF = 0.35;
const DEFAULT_ASPECT = 4 / 3;

export const clamp = (value: number, min = -1, max = 1) => Math.min(max, Math.max(min, value));

/** Zona muerta en el centro, sin salto al salir de ella. */
export function deadZone(value: number, zone = DEAD_ZONE): number {
  const abs = Math.abs(value);
  if (abs <= zone) return 0;
  return (Math.sign(value) * (abs - zone)) / (1 - zone);
}

const PALM_IDS = [
  LANDMARK.wrist,
  LANDMARK.indexMcp,
  LANDMARK.middleMcp,
  LANDMARK.ringMcp,
  LANDMARK.pinkyMcp,
] as const;

/** Centro de la palma en la pantalla espejada, sin crear objetos (`out` opcional). */
export function mirroredPalm(hand: HandLandmarks, out: { x: number; y: number } = { x: 0, y: 0 }) {
  let x = 0;
  let y = 0;
  let count = 0;
  for (const id of PALM_IDS) {
    const point = hand[id];
    if (!point) continue;
    x += point.x;
    y += point.y;
    count++;
  }
  out.x = count ? 1 - x / count : 0.5;
  out.y = count ? y / count : 0.5;
  return out;
}

function steerCore(
  left: { x: number; y: number; size: number } | null,
  right: { x: number; y: number; size: number } | null,
  neutralY: number,
  neutralSize: number,
  aspect: number,
  out: SteerResult,
): SteerResult {
  if (left && right) {
    // Girar el volante a la derecha baja la mano derecha y sube la izquierda.
    const angle = Math.atan2(right.y - left.y, Math.max(1e-4, (right.x - left.x) * aspect));
    const height = (left.y + right.y) / 2;
    const size = (left.size + right.size) / 2;
    out.roll = clamp((angle * 180) / Math.PI / WHEEL_FULL_DEG);
    out.pitch = clamp((neutralY - height) / PITCH_RANGE);
    out.throttle =
      neutralSize > 0 ? clamp((size / neutralSize - PUSH_FROM) / (PUSH_TO - PUSH_FROM), 0, 1) : 0;
    out.present = 2;
    return out;
  }
  const one = left ?? right;
  if (one) {
    out.roll = clamp((one.x - 0.5) / ONE_HAND_RANGE);
    out.pitch = clamp((neutralY - one.y) / PITCH_RANGE);
    out.throttle =
      neutralSize > 0
        ? clamp((one.size / neutralSize - PUSH_FROM) / (PUSH_TO - PUSH_FROM), 0, 1)
        : 0;
    out.present = 1;
    return out;
  }
  out.roll = 0;
  out.pitch = 0;
  out.throttle = 0;
  out.present = 0;
  return out;
}

/**
 * Dos manos como un volante (o los mandos de un avión): `roll` sale del ángulo de la línea
 * entre las palmas, `pitch` de su altura media contra el reposo y `throttle` de cuánto se
 * acercaron a la cámara. Con una sola mano, su posición horizontal es el volante. Sin estado
 * ni suavizado (eso lo hace `MotionInput`).
 */
export function steerFromHands(
  hands: readonly HandLandmarks[],
  options: SteerOptions = {},
): SteerResult {
  const palms = hands
    .slice(0, 2)
    .map((hand) => ({ ...mirroredPalm(hand), size: handSize(hand) }))
    .sort((a, b) => a.x - b.x);
  return steerCore(
    palms[0] ?? null,
    palms[1] ?? null,
    options.neutralY ?? 0.5,
    options.neutralSize ?? 0,
    options.aspect ?? DEFAULT_ASPECT,
    { roll: 0, pitch: 0, throttle: 0, present: 0 },
  );
}

/**
 * Inclinación del cuerpo para juegos de esquivar: dónde está la cabeza en el cuadro
 * (espejada: correrse a la derecha da positivo) más un poco de la inclinación de la cabeza
 * hacia el hombro. 0 sin cara.
 */
export function bodyLean(face: FaceInput | null | undefined, rollWeight = 0.25): number {
  const count = face?.landmarks.length ?? 0;
  if (!face || count === 0) return 0;
  let x = 0;
  for (const point of face.landmarks) x += point.x;
  const position = clamp((0.5 - x / count) / LEAN_RANGE);
  const tilt = clamp(face.roll / 28);
  return clamp(position + tilt * rollWeight);
}

function emptyHand(): MotionHand {
  return {
    x: 0.5,
    y: 0.5,
    vx: 0,
    vy: 0,
    speed: 0,
    size: 0,
    pose: "none",
    fist: false,
    open: false,
    visible: false,
  };
}

export function createControls(): MotionControls {
  return {
    steer: 0,
    pitch: 0,
    throttle: 0,
    boost: false,
    lean: 0,
    fists: false,
    present: 0,
    hands: [emptyHand(), emptyHand()],
    source: "none",
    t: 0,
  };
}

function copyHand(from: MotionHand, to: MotionHand): void {
  to.x = from.x;
  to.y = from.y;
  to.vx = from.vx;
  to.vy = from.vy;
  to.speed = from.speed;
  to.size = from.size;
  to.pose = from.pose;
  to.fist = from.fist;
  to.open = from.open;
  to.visible = from.visible;
}

class HandSlot {
  readonly hand = emptyHand();
  private readonly fx = new OneEuroFilter(1.6, 6);
  private readonly fy = new OneEuroFilter(1.6, 6);
  private readonly estimator = new PoseEstimator();
  private seenAt = -Infinity;
  private fresh = true;

  get lastSeen(): number {
    return this.seenAt;
  }

  feed(
    palm: { x: number; y: number },
    landmarks: HandLandmarks,
    world: HandLandmarks | undefined,
    gesture: ModelGesture | undefined,
    t: number,
  ): void {
    const hand = this.hand;
    if (this.fresh) {
      this.fx.reset();
      this.fy.reset();
      this.estimator.reset();
    }
    const x = this.fx.filter(palm.x, t);
    const y = this.fy.filter(palm.y, t);
    if (this.fresh) {
      hand.vx = 0;
      hand.vy = 0;
      // La primera lectura no tiene historia: se clasifica directo.
      hand.pose = classifyPose(landmarks, world);
      this.estimator.update(landmarks, world, gesture);
    } else {
      const dt = Math.max(1e-3, (t - this.seenAt) / 1000);
      // La velocidad se suaviza un poco: un cuadro ruidoso no dispara un golpe.
      hand.vx += ((x - hand.x) / dt - hand.vx) * 0.6;
      hand.vy += ((y - hand.y) / dt - hand.vy) * 0.6;
      hand.pose = this.estimator.update(landmarks, world, gesture);
    }
    hand.x = x;
    hand.y = y;
    hand.speed = Math.hypot(hand.vx, hand.vy);
    hand.size = handSize(landmarks);
    hand.fist = hand.pose === "fist";
    hand.open = hand.pose === "open";
    hand.visible = true;
    this.seenAt = t;
    this.fresh = false;
  }

  /** Sin lectura en este cuadro: se sostiene un momento y después se suelta. */
  expire(t: number, hold = HOLD_MS): void {
    if (this.fresh) return;
    if (t - this.seenAt > hold) this.clear();
  }

  clear(): void {
    const hand = this.hand;
    hand.visible = false;
    hand.vx = 0;
    hand.vy = 0;
    hand.speed = 0;
    hand.fist = false;
    hand.open = false;
    hand.pose = "none";
    this.fresh = true;
    this.seenAt = -Infinity;
  }
}

/**
 * De cuadros de la cámara a controles estables. `update()` con cada cuadro de manos (y la
 * última cara, si se usa); `tick()` en cada cuadro de pantalla para que los valores vuelvan
 * al centro cuando la cámara deja de ver las manos. No crea objetos por cuadro.
 */
export class MotionInput {
  readonly controls = createControls();
  private readonly slots: [HandSlot, HandSlot] = [new HandSlot(), new HandSlot()];
  private readonly rollFilter = new OneEuroFilter(1.4, 2.5);
  private readonly pitchFilter = new OneEuroFilter(1.2, 2.5);
  private readonly leanFilter = new OneEuroFilter(1.2, 2);
  private readonly raw: SteerResult = { roll: 0, pitch: 0, throttle: 0, present: 0 };
  private readonly palmA = { x: 0, y: 0 };
  private readonly palmB = { x: 0, y: 0 };
  private readonly left = { x: 0, y: 0, size: 0 };
  private readonly right = { x: 0, y: 0, size: 0 };
  private neutralY = 0.5;
  private neutralSize = 0;
  private learnStart = -1;
  private learnSamples = 0;
  private learned = false;
  private lastHandsAt = -Infinity;
  private lastTick = -1;
  private hasLean = false;
  /** Espera antes de soltar una mano: más larga si la cámara entrega pocos cuadros. */
  private hold: number = HOLD_MS;
  private lastFrameAt = -1;

  /** `true` cuando ya se aprendió el medio (altura y tamaño de las manos en reposo). */
  get calibrated(): boolean {
    return this.learned;
  }

  get neutral(): { y: number; size: number } {
    return { y: this.neutralY, size: this.neutralSize };
  }

  /** Vuelve a aprender el medio con el próximo segundo de manos a la vista. */
  calibrate(): void {
    this.learned = false;
    this.learnStart = -1;
    this.learnSamples = 0;
  }

  reset(): void {
    this.slots[0].clear();
    this.slots[1].clear();
    this.rollFilter.reset();
    this.pitchFilter.reset();
    this.leanFilter.reset();
    this.calibrate();
    this.neutralY = 0.5;
    this.neutralSize = 0;
    this.lastHandsAt = -Infinity;
    this.lastTick = -1;
    this.hasLean = false;
    this.hold = HOLD_MS;
    this.lastFrameAt = -1;
    const fresh = createControls();
    const c = this.controls;
    c.steer = c.pitch = c.throttle = c.lean = 0;
    c.boost = c.fists = false;
    c.present = 0;
    c.source = "none";
    copyHand(fresh.hands[0], c.hands[0]);
    copyHand(fresh.hands[1], c.hands[1]);
  }

  update(frame: HandsInput, face?: FaceInput | null): MotionControls {
    const { hands, world, gestures, t } = frame;
    const aspect = frame.aspect ?? DEFAULT_ASPECT;
    if (this.lastFrameAt >= 0) {
      const gap = Math.min(1000, Math.max(0, t - this.lastFrameAt));
      this.hold = Math.max(HOLD_MS, gap * 2.5);
    }
    this.lastFrameAt = t;
    const [s0, s1] = this.slots;
    const count = Math.min(2, hands.length);

    if (count === 2) {
      const a = mirroredPalm(hands[0]!, this.palmA);
      const b = mirroredPalm(hands[1]!, this.palmB);
      const first = a.x <= b.x ? 0 : 1;
      const second = 1 - first;
      s0.feed(first === 0 ? a : b, hands[first]!, world?.[first], gestures?.[first], t);
      s1.feed(second === 0 ? a : b, hands[second]!, world?.[second], gestures?.[second], t);
    } else if (count === 1) {
      const palm = mirroredPalm(hands[0]!, this.palmA);
      // La misma mano que venía siguiéndose (la más cercana); si no hay, la de su lado.
      const d0 = s0.hand.visible ? Math.hypot(palm.x - s0.hand.x, palm.y - s0.hand.y) : Infinity;
      const d1 = s1.hand.visible ? Math.hypot(palm.x - s1.hand.x, palm.y - s1.hand.y) : Infinity;
      const pick =
        d0 === Infinity && d1 === Infinity ? (palm.x < 0.5 ? s0 : s1) : d0 <= d1 ? s0 : s1;
      pick.feed(palm, hands[0]!, world?.[0], gestures?.[0], t);
      (pick === s0 ? s1 : s0).expire(t, this.hold);
    } else {
      s0.expire(t, this.hold);
      s1.expire(t, this.hold);
    }
    if (count > 0) this.lastHandsAt = t;

    const h0 = s0.hand;
    const h1 = s1.hand;
    const visible = (h0.visible ? 1 : 0) + (h1.visible ? 1 : 0);
    const c = this.controls;

    if (count > 0 && visible > 0) {
      let left: typeof this.left | null = null;
      let right: typeof this.right | null = null;
      if (h0.visible) {
        left = this.left;
        left.x = h0.x;
        left.y = h0.y;
        left.size = h0.size;
      }
      if (h1.visible) {
        right = this.right;
        right.x = h1.x;
        right.y = h1.y;
        right.size = h1.size;
      }
      this.learn(left, right, t);
      steerCore(left, right, this.neutralY, this.learned ? this.neutralSize : 0, aspect, this.raw);
      // Mientras se aprende el medio no hay cabeceo (la altura actual ES el medio).
      const pitch = this.learned ? this.raw.pitch : 0;
      c.steer = clamp(this.rollFilter.filter(deadZone(this.raw.roll), t));
      c.pitch = clamp(this.pitchFilter.filter(deadZone(pitch), t));
      c.throttle = this.raw.throttle;
      c.boost = c.boost ? c.throttle > BOOST_OFF : c.throttle > BOOST_ON;
    }
    if (face !== undefined) {
      const has = Boolean(face && face.landmarks.length > 0);
      this.hasLean = has;
      if (has) c.lean = clamp(this.leanFilter.filter(deadZone(bodyLean(face), 0.05), t));
    }
    copyHand(h0, c.hands[0]);
    copyHand(h1, c.hands[1]);
    c.present = visible as 0 | 1 | 2;
    c.fists = visible > 0 && (!h0.visible || h0.fist) && (!h1.visible || h1.fist);
    c.source = visible > 0 || this.hasLean ? "camera" : "none";
    if (!this.hasLean) c.lean = c.steer;
    c.t = t;
    this.lastTick = t;
    return c;
  }

  /** Cada cuadro de pantalla: si la cámara dejó de ver las manos, todo vuelve al centro. */
  tick(t: number): MotionControls {
    const c = this.controls;
    const dt = this.lastTick < 0 ? 0 : Math.max(0, (t - this.lastTick) / 1000);
    this.lastTick = t;
    if (t - this.lastHandsAt <= this.hold) return c;
    this.slots[0].expire(t, this.hold);
    this.slots[1].expire(t, this.hold);
    copyHand(this.slots[0].hand, c.hands[0]);
    copyHand(this.slots[1].hand, c.hands[1]);
    const visible = (c.hands[0].visible ? 1 : 0) + (c.hands[1].visible ? 1 : 0);
    c.present = visible as 0 | 1 | 2;
    if (visible === 0) {
      const keep = Math.exp(-dt / 0.22);
      c.steer = Math.abs(c.steer) < 1e-3 ? 0 : c.steer * keep;
      c.pitch = Math.abs(c.pitch) < 1e-3 ? 0 : c.pitch * keep;
      c.throttle *= keep;
      c.boost = false;
      c.fists = false;
      if (!this.hasLean) {
        c.lean = c.steer;
        c.source = "none";
      }
      this.rollFilter.reset(c.steer);
      this.pitchFilter.reset(c.pitch);
    }
    return c;
  }

  private learn(
    left: { y: number; size: number } | null,
    right: { y: number; size: number } | null,
    t: number,
  ): void {
    if (this.learned) return;
    const n = (left ? 1 : 0) + (right ? 1 : 0);
    if (n === 0) return;
    const y = ((left?.y ?? 0) + (right?.y ?? 0)) / n;
    const size = ((left?.size ?? 0) + (right?.size ?? 0)) / n;
    if (this.learnStart < 0) {
      this.learnStart = t;
      this.learnSamples = 0;
      this.neutralY = y;
      this.neutralSize = size;
    }
    this.learnSamples++;
    this.neutralY += (y - this.neutralY) / this.learnSamples;
    this.neutralSize += (size - this.neutralSize) / this.learnSamples;
    if (t - this.learnStart >= NEUTRAL_MS) this.learned = true;
  }
}

export type FallbackKey = "left" | "right" | "up" | "down" | "boost";

/** Tecla (`event.key`) → control del teclado de respaldo; `null` si no es una de las suyas. */
export function fallbackKey(key: string): FallbackKey | null {
  switch (key) {
    case "ArrowLeft":
    case "a":
    case "A":
      return "left";
    case "ArrowRight":
    case "d":
    case "D":
      return "right";
    case "ArrowUp":
    case "w":
    case "W":
      return "up";
    case "ArrowDown":
    case "s":
    case "S":
      return "down";
    case " ":
    case "Spacebar":
    case "Shift":
      return "boost";
    default:
      return null;
  }
}

/** Qué tan rápido llega una tecla a fondo y vuelve al centro (por segundo). */
const KEY_ATTACK = 4.5;
const KEY_RELEASE = 6;

/**
 * Controles sin cámara: flechas o WASD (con rampa, para que no sea todo o nada), Espacio o
 * Shift para el impulso, y el puntero (mouse o dedo): su posición es una "mano" y, mientras
 * está apretado, también maneja (a los costados del centro = volante, arriba/abajo = cabeceo).
 */
export class FallbackInput {
  readonly controls = createControls();
  private readonly keys: Record<FallbackKey, boolean> = {
    left: false,
    right: false,
    up: false,
    down: false,
    boost: false,
  };
  private pointerSeen = false;
  private pointerDown = false;
  private px = 0.5;
  private py = 0.5;
  private usedKeys = false;

  key(key: FallbackKey, down: boolean): void {
    this.keys[key] = down;
    if (down) this.usedKeys = true;
  }

  /** Posición del puntero (0–1 de la pantalla) o `null` si salió. */
  pointer(x: number | null, y = 0.5, down = false): void {
    if (x === null) {
      this.pointerSeen = false;
      this.pointerDown = false;
      return;
    }
    this.pointerSeen = true;
    this.pointerDown = down;
    this.px = clamp(x, 0, 1);
    this.py = clamp(y, 0, 1);
    if (down) this.usedKeys = false;
  }

  releaseAll(): void {
    for (const key of Object.keys(this.keys) as FallbackKey[]) this.keys[key] = false;
    this.pointerDown = false;
  }

  get active(): boolean {
    const k = this.keys;
    return k.left || k.right || k.up || k.down || k.boost || this.pointerDown;
  }

  step(dt: number, t = 0): MotionControls {
    const c = this.controls;
    const k = this.keys;
    const hand = c.hands[0];
    let steerTarget = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    let pitchTarget = (k.up ? 1 : 0) - (k.down ? 1 : 0);
    if (this.pointerDown && steerTarget === 0 && pitchTarget === 0) {
      steerTarget = clamp((this.px - 0.5) / 0.25);
      pitchTarget = clamp((0.5 - this.py) / 0.25);
    }
    c.steer = approach(c.steer, steerTarget, dt);
    c.pitch = approach(c.pitch, pitchTarget, dt);
    c.boost = k.boost;
    c.throttle = k.boost ? 1 : 0;
    c.lean = c.steer;

    if (this.pointerSeen) {
      if (hand.visible && dt > 0) {
        hand.vx += ((this.px - hand.x) / dt - hand.vx) * 0.6;
        hand.vy += ((this.py - hand.y) / dt - hand.vy) * 0.6;
      } else {
        hand.vx = 0;
        hand.vy = 0;
      }
      hand.x = this.px;
      hand.y = this.py;
      hand.speed = Math.hypot(hand.vx, hand.vy);
      hand.size = 0.1;
      hand.visible = true;
      hand.fist = this.pointerDown;
      hand.open = !this.pointerDown;
      hand.pose = this.pointerDown ? "fist" : "open";
    } else {
      hand.visible = false;
      hand.vx = hand.vy = hand.speed = 0;
      hand.fist = hand.open = false;
      hand.pose = "none";
    }
    c.present = hand.visible ? 1 : 0;
    c.fists = hand.visible && hand.fist;
    c.source = this.usedKeys || !this.pointerSeen ? "keyboard" : "pointer";
    c.t = t;
    return c;
  }
}

function approach(value: number, target: number, dt: number): number {
  const towardCentre = target === 0 || Math.sign(target) !== Math.sign(value);
  const rate = (towardCentre ? KEY_RELEASE : KEY_ATTACK) * dt;
  if (Math.abs(target - value) <= rate) return target;
  return value + Math.sign(target - value) * rate;
}

/**
 * Lo que lee el juego: la cámara y el teclado sumados (así se puede corregir con una tecla
 * aunque la cámara esté prendida). Las manos son las de la cámara si ve alguna; si no, el
 * puntero.
 */
export function mixControls(
  camera: MotionControls,
  fallback: MotionControls,
  out: MotionControls,
): MotionControls {
  const tracked = camera.source === "camera";
  out.steer = clamp(camera.steer + fallback.steer);
  out.pitch = clamp(camera.pitch + fallback.pitch);
  out.throttle = clamp(Math.max(camera.throttle, fallback.throttle), 0, 1);
  out.boost = camera.boost || fallback.boost;
  out.lean = clamp(camera.lean + fallback.lean);
  const hands = camera.present > 0 ? camera : fallback;
  copyHand(hands.hands[0], out.hands[0]);
  copyHand(hands.hands[1], out.hands[1]);
  out.present = hands.present;
  out.fists = hands.fists;
  const fallbackUsed =
    fallback.steer !== 0 || fallback.pitch !== 0 || fallback.boost || fallback.present > 0;
  out.source = tracked && !(camera.present === 0 && fallbackUsed) ? "camera" : fallback.source;
  out.t = Math.max(camera.t, fallback.t);
  return out;
}

/** Puntaje récord de un juego en `localStorage` (clave `flow-aura:games:<slug>:best`). */
export const bestScoreKey = (slug: string) => `flow-aura:games:${slug}:best`;

export interface BestStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function readBest(slug: string, store: BestStore | null): number {
  try {
    const value = Number(store?.getItem(bestScoreKey(slug)));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

/** Guarda el puntaje si supera al récord. Devuelve el récord vigente y si es nuevo. */
export function commitBest(
  slug: string,
  score: number,
  store: BestStore | null,
): { best: number; record: boolean } {
  const previous = readBest(slug, store);
  const value = Math.max(0, Math.floor(score));
  if (value <= previous) return { best: previous, record: false };
  try {
    store?.setItem(bestScoreKey(slug), String(value));
  } catch {
    // Sin almacenamiento, el récord dura la sesión.
  }
  return { best: value, record: true };
}
