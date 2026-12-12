import { nearFrameEdge } from "./features";
import { handSize, palmCenter, type HandLandmarks, type Point, type Pose } from "./pose";

/**
 * Modo puntero: la mano mueve un puntero por la pantalla, como en un trackpad en el aire.
 *
 * - Manda el centro de la palma (no las puntas de los dedos): cerrar la pinza no lo corre.
 * - La zona que cubre la pantalla es una "caja" alrededor de donde apareció la mano, del
 *   tamaño de unas manos: el mismo movimiento del brazo recorre la pantalla de cerca o de
 *   lejos, y nunca hace falta llevar la mano al borde del cuadro (donde la cámara la pierde).
 *   Empujar contra un borde de la pantalla arrastra la caja: se reacomoda sola.
 * - La pinza es el botón: un toque corto es un clic, donde estaba el puntero justo antes de
 *   cerrar los dedos; pinza sostenida y movida arrastra la página (como con el dedo).
 * - Si la mano se sale del cuadro, el puntero se queda quieto en vez de saltar.
 */

/** Filtro One Euro (Casiez y otros, 2012) para un valor que llega con su tiempo en ms. */
export class OneEuroFilter {
  private value: number | null = null;
  private derivative = 0;
  private last = 0;

  constructor(
    private readonly minCutoff = 1.2,
    private readonly beta = 3,
    private readonly derivativeCutoff = 1,
  ) {}

  private static alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(value: number, t: number): number {
    if (this.value === null) {
      this.value = value;
      this.last = t;
      return value;
    }
    const dt = Math.max(1e-3, (t - this.last) / 1000);
    this.last = t;
    const speed = (value - this.value) / dt;
    this.derivative += (speed - this.derivative) * OneEuroFilter.alpha(this.derivativeCutoff, dt);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.derivative);
    this.value += (value - this.value) * OneEuroFilter.alpha(cutoff, dt);
    return this.value;
  }

  /** Arranca de nuevo; con `value`, desde ahí (sin salto). */
  reset(value: number | null = null): void {
    this.value = value;
    this.derivative = 0;
  }
}

/** Tamaño de la caja, en tamaños de mano (muñeca → base del dedo medio). */
export const POINTER_BOX = { width: 4.4, height: 2.9 } as const;
/** Margen del cuadro al que la palma no llega sin que la mano se corte. */
const FRAME_MARGIN = 0.06;
/** La muñeca queda debajo de la palma: abajo hace falta más margen (en tamaños de mano). */
const WRIST_DROP = 0.7;
/** Sin mano durante este tiempo, el puntero se va (ms). Menos que eso, espera quieto. */
export const POINTER_LOST_MS = 450;
/** El clic va donde estaba el puntero este tiempo antes de cerrar la pinza (ms). */
const PRESS_LOOKBACK_MS = 140;
/** Recorrido con la pinza cerrada (fracción de pantalla) desde el que es un arrastre. */
export const DRAG_START = 0.05;
/** Una pinza más larga que esto, quieta, no es un clic (ms). */
const CLICK_MAX_MS = 1400;

export interface PointerOptions {
  /**
   * Velocidad del puntero: 1 es la normal; más alto, la caja es más chica (menos recorrido
   * de la mano para cruzar la pantalla); más bajo, más tranquila.
   */
  gain?: number;
}

export interface PointerFrame {
  /** Dónde va el puntero (0–1 de la pantalla) o `null` si no hay mano. */
  position: Point | null;
  /** Pinza cerrada. */
  pressed: boolean;
  /** Pinza cerrada y en movimiento: arrastra la página. */
  dragging: boolean;
  /** Clic en este cuadro (dónde). */
  click: Point | null;
  /** Cuánto arrastró en este cuadro, en fracciones de pantalla (positivo: a la derecha y abajo). */
  drag: { dx: number; dy: number };
  /** La mano se sale del cuadro: el puntero espera quieto. */
  held: boolean;
}

const IDLE: PointerFrame = {
  position: null,
  pressed: false,
  dragging: false,
  click: null,
  drag: { dx: 0, dy: 0 },
  held: false,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Sigue a la mano principal cuadro a cuadro y dice dónde va el puntero y qué hace. */
export class PointerSession {
  private gain: number;
  private readonly fx = new OneEuroFilter(1, 2.4);
  private readonly fy = new OneEuroFilter(1, 2.4);
  /** Centro de la caja (unidades del lado corto, x espejada) y tamaño de mano suavizado. */
  private center: Point | null = null;
  private size = 0;
  private position: Point | null = null;
  private history: { t: number; x: number; y: number }[] = [];
  private press: { t: number; at: Point; origin: Point; last: Point; dragging: boolean } | null =
    null;
  private lostSince: number | null = null;

  constructor(options: PointerOptions = {}) {
    this.gain = options.gain ?? 1;
  }

  configure(options: PointerOptions): void {
    if (options.gain !== undefined) this.gain = options.gain;
  }

  reset(): void {
    this.center = null;
    this.size = 0;
    this.position = null;
    this.history = [];
    this.press = null;
    this.lostSince = null;
    this.fx.reset();
    this.fy.reset();
  }

  /**
   * Procesa un cuadro: la mano principal (puntos de la imagen, sin espejar), su pose, el
   * tiempo (ms) y el ancho/alto de la imagen de la cámara.
   */
  update(hand: HandLandmarks | undefined, pose: Pose, t: number, aspect = 1): PointerFrame {
    if (!hand || hand.length < 21) {
      this.lostSince ??= t;
      // Un cuadro sin mano (el modelo parpadea) no borra el puntero; la pinza sí se cancela.
      this.press = null;
      if (t - this.lostSince >= POINTER_LOST_MS || !this.position) {
        this.reset();
        return IDLE;
      }
      return { ...IDLE, position: this.position, held: true };
    }
    this.lostSince = null;

    const ratio = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
    const width = ratio >= 1 ? ratio : 1;
    const height = ratio >= 1 ? 1 : 1 / ratio;
    const scale = (point: Point): Point => ({ x: point.x * width, y: point.y * height });
    const palm = scale(palmCenter(hand));
    // Espejo: la derecha de quien mira es la izquierda de la imagen.
    const hx = width - palm.x;
    const hy = palm.y;
    const wrist = hand[0] as Point;
    const knuckle = hand[9] as Point;
    const measured =
      Math.hypot((wrist.x - knuckle.x) * width, (wrist.y - knuckle.y) * height) || handSize(hand);
    this.size = this.size === 0 ? measured : this.size + (measured - this.size) * 0.08;

    // La caja, dentro de la parte del cuadro a la que la palma llega entera.
    const minX = FRAME_MARGIN;
    const maxX = width - FRAME_MARGIN;
    const minY = FRAME_MARGIN + this.size * 0.4;
    const maxY = height - FRAME_MARGIN - this.size * WRIST_DROP;
    const halfW = Math.min((POINTER_BOX.width * this.size) / this.gain, maxX - minX) / 2;
    const halfH =
      Math.min((POINTER_BOX.height * this.size) / this.gain, Math.max(0.1, maxY - minY)) / 2;
    const fit = (center: Point): Point => ({
      x: clamp(center.x, minX + halfW, Math.max(minX + halfW, maxX - halfW)),
      y: clamp(center.y, minY + halfH, Math.max(minY + halfH, maxY - halfH)),
    });
    this.center = fit(this.center ?? { x: hx, y: hy });

    if (nearFrameEdge(hand) && this.position) {
      // La mano se está yendo del cuadro: lo que se mide ahí no sirve.
      return { ...IDLE, position: this.position, pressed: this.press !== null, held: true };
    }

    let u = 0.5 + (hx - this.center.x) / (2 * halfW);
    let v = 0.5 + (hy - this.center.y) / (2 * halfH);
    if (!this.press) {
      // Empujar contra un borde corre la caja: la mano nunca "se queda sin pantalla".
      const overU = u - clamp(u, 0, 1);
      const overV = v - clamp(v, 0, 1);
      if (overU !== 0 || overV !== 0) {
        this.center = fit({
          x: this.center.x + overU * 2 * halfW,
          y: this.center.y + overV * 2 * halfH,
        });
        u = clamp(u, 0, 1);
        v = clamp(v, 0, 1);
      }
    }
    const x = this.fx.filter(u, t);
    const y = this.fy.filter(v, t);
    const pinching = pose === "pinch";

    if (pinching && !this.press) {
      // El clic va adonde apuntaba antes de que los dedos empezaran a cerrarse.
      const before = [...this.history].reverse().find((item) => item.t <= t - PRESS_LOOKBACK_MS);
      const at = before ? { x: before.x, y: before.y } : (this.position ?? { x, y });
      this.press = { t, at, origin: { x, y }, last: { x, y }, dragging: false };
    }

    if (this.press) {
      const press = this.press;
      const frame: PointerFrame = {
        position: press.at,
        pressed: pinching,
        dragging: press.dragging,
        click: null,
        drag: { dx: 0, dy: 0 },
        held: false,
      };
      if (pinching) {
        if (!press.dragging && Math.hypot(x - press.origin.x, y - press.origin.y) > DRAG_START) {
          press.dragging = true;
          press.last = { x, y };
        } else if (press.dragging) {
          frame.drag = { dx: x - press.last.x, dy: y - press.last.y };
          press.last = { x, y };
        }
        frame.dragging = press.dragging;
        this.position = press.at;
        return frame;
      }
      // Soltó: clic si no arrastró ni se quedó colgado; el puntero sigue desde donde estaba.
      if (!press.dragging && t - press.t <= CLICK_MAX_MS) frame.click = press.at;
      this.center = fit({
        x: hx - (press.at.x - 0.5) * 2 * halfW,
        y: hy - (press.at.y - 0.5) * 2 * halfH,
      });
      this.fx.reset(press.at.x);
      this.fy.reset(press.at.y);
      this.press = null;
      this.history = [];
      this.position = press.at;
      frame.dragging = false;
      return frame;
    }

    const position = { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
    this.position = position;
    this.history.push({ t, ...position });
    while ((this.history[0]?.t ?? t) < t - 400) this.history.shift();
    return { ...IDLE, position };
  }
}
