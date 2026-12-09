import { LANDMARK, type HandLandmarks, type Point } from "./pose";

/**
 * Modo puntero: la mano mueve un puntero por la pantalla. El punto que manda está entre la
 * punta del pulgar y la del índice (al hacer la pinza los dos van hacia ahí, así el clic no
 * corre el puntero) y se suaviza con un filtro "One Euro": quieto no tiembla y rápido no se
 * atrasa.
 */

/**
 * Parte de la imagen de la cámara que cubre toda la pantalla: nadie llega con la mano a los
 * bordes del cuadro, así que alcanza con moverla por el centro.
 */
export const POINTER_REGION = { left: 0.2, right: 0.8, top: 0.16, bottom: 0.7 } as const;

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

  reset(): void {
    this.value = null;
    this.derivative = 0;
  }
}

/** El punto de la mano que mueve el puntero (coordenadas de la imagen). */
export function pointerAnchor(hand: HandLandmarks): Point {
  const thumb = hand[LANDMARK.thumbTip] ?? { x: 0.5, y: 0.5 };
  const index = hand[LANDMARK.indexTip] ?? thumb;
  return { x: (thumb.x + index.x) / 2, y: (thumb.y + index.y) / 2 };
}

const fit = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Lleva un punto de la imagen (sin espejar) a la pantalla, de 0 a 1 en cada eje: espejado,
 * como en un espejo, y estirado desde la región central.
 */
export function toScreen(point: Point, region = POINTER_REGION): Point {
  return {
    x: fit((region.right - point.x) / (region.right - region.left)),
    y: fit((point.y - region.top) / (region.bottom - region.top)),
  };
}

/** Sigue a la mano principal y devuelve dónde va el puntero (0–1 de la pantalla). */
export class PointerTracker {
  private readonly x = new OneEuroFilter();
  private readonly y = new OneEuroFilter();

  update(hand: HandLandmarks | undefined, t: number): Point | null {
    if (!hand || hand.length < 21) {
      this.reset();
      return null;
    }
    const target = toScreen(pointerAnchor(hand));
    return { x: this.x.filter(target.x, t), y: this.y.filter(target.y, t) };
  }

  reset(): void {
    this.x.reset();
    this.y.reset();
  }
}
