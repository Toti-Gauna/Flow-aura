import { LANDMARK, type HandLandmarks, type Point } from "./pose";

/**
 * Inclinar la mano para bajar y subir. Con la palma hacia la pantalla, bajar las puntas de
 * los dedos (hacia la pantalla: la palma mira un poco al piso) baja; subirlas (hacia quien
 * la mueve: la palma mira un poco al techo) sube. Se mide el cabeceo de la mano respecto de
 * su posición del medio, que se aprende sola: cada persona sostiene la mano a su manera.
 */

/** Grados de inclinación que alcanzan para bajar o subir (lo ajusta la calibración). */
export const DEFAULT_TILT = 18;

const KNUCKLES = [LANDMARK.indexMcp, LANDMARK.middleMcp, LANDMARK.ringMcp, LANDMARK.pinkyMcp];

/**
 * Cabeceo de la mano, en grados: el ángulo de la muñeca a los nudillos en el plano vertical
 * que mira a la cámara. 0 con los dedos hacia arriba; crece cuando las puntas van hacia la
 * cámara y baja cuando se alejan. Usa la profundidad (`z`, menor = más cerca de la cámara):
 * con los puntos 3D del modelo (en metros) o, si no hay, con los de la imagen (`aspect` es
 * ancho/alto: la `z` de la imagen va en la escala del ancho). Sin profundidad, `null`.
 */
export function handPitch(hand: HandLandmarks, aspect = 1): number | null {
  const wrist = hand[LANDMARK.wrist];
  if (!wrist || wrist.z === undefined) return null;
  let dy = 0;
  let dz = 0;
  let count = 0;
  for (const index of KNUCKLES) {
    const point: Point | undefined = hand[index];
    if (!point || point.z === undefined) continue;
    dy += point.y - wrist.y;
    dz += point.z - wrist.z;
    count++;
  }
  if (count === 0) return null;
  const ratio = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  // En la imagen, `y` va en fracciones del alto y `z` en las del ancho: se igualan.
  const y = dy / count / ratio;
  const z = dz / count;
  return (Math.atan2(-z, -y) * 180) / Math.PI;
}

/** Cabeceo con los puntos 3D si los hay (más estables); si no, con los de la imagen. */
export function pitchOf(
  image: HandLandmarks,
  world: HandLandmarks | undefined,
  aspect: number,
): number | null {
  return (world && handPitch(world, 1)) ?? handPitch(image, aspect);
}

export type TiltDirection = "up" | "down";

export interface TiltOptions {
  /** Grados para disparar (desde la posición del medio). */
  threshold?: number;
  /** Primera repetición con la mano inclinada (ms). */
  repeatDelayMs?: number;
  /** Repeticiones siguientes (ms). */
  repeatMs?: number;
  /** Repeticiones con la mano muy inclinada (ms). */
  fastRepeatMs?: number;
}

/** Cuadros para aprender la posición del medio cuando aparece la mano. */
const WARMUP_FRAMES = 6;
/** Cuadros seguidos inclinada para tomarla en serio (filtra un salto del modelo). */
const CONFIRM_FRAMES = 2;
/** Al volver por debajo de esta fracción del umbral, frena. */
const RELEASE = 0.55;
/** Cerca del medio (fracción del umbral), la posición del medio se reacomoda despacio. */
const ADAPT_ZONE = 0.4;
const ADAPT_RATE = 0.03;
/** Suavizado del cabeceo (0–1: cuánto pesa el cuadro nuevo). */
const SMOOTH = 0.5;
/** Desde esta inclinación (múltiplo del umbral) repite más rápido. */
const FAST = 2.2;
/**
 * Mientras la mano se traslada (y un rato después), el medio sigue al cabeceo: subir o bajar
 * la mano cambia cómo la ve la cámara, y eso no es inclinarla. Inclinar es girar la muñeca
 * con la mano en su lugar.
 */
const TRAVEL_RATE = 0.35;
const TRAVEL_SETTLE_MS = 220;
/** Con la mano inclinada, la pose puede fallar unos cuadros (se ve acortada): se espera (ms). */
const HOLD_GRACE_MS = 260;
/** Un salto de más de estos grados en un cuadro es del modelo, no de la mano. */
const MAX_JUMP = 28;

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

/**
 * Convierte el cabeceo de la mano en pasos hacia abajo o hacia arriba. Al pasar el umbral da
 * un paso; si la mano sigue inclinada, repite (como mantener apretada una flecha), más
 * rápido cuanto más inclinada. Al volver cerca del medio, frena.
 */
export class TiltDetector {
  private threshold: number;
  private readonly repeatDelayMs: number;
  private readonly repeatMs: number;
  private readonly fastRepeatMs: number;

  private warmup: number[] = [];
  private neutral: number | null = null;
  private smooth: number | null = null;
  private pending: { direction: TiltDirection; frames: number } | null = null;
  private holding: { direction: TiltDirection; last: number; repeats: number } | null = null;
  private travelledAt: number | null = null;
  private inactiveSince: number | null = null;
  private recent: number[] = [];

  constructor(options: TiltOptions = {}) {
    this.threshold = options.threshold ?? DEFAULT_TILT;
    this.repeatDelayMs = options.repeatDelayMs ?? 520;
    this.repeatMs = options.repeatMs ?? 320;
    this.fastRepeatMs = options.fastRepeatMs ?? 200;
  }

  /** Umbral actual (grados). */
  get tiltThreshold(): number {
    return this.threshold;
  }

  configure(threshold: number): void {
    this.threshold = threshold;
  }

  /** Posición del medio aprendida (grados), o `null` mientras aprende. */
  get baseline(): number | null {
    return this.neutral;
  }

  /** Inclinación actual respecto del medio (grados; positivo = puntas abajo). */
  get delta(): number {
    return this.neutral === null || this.smooth === null ? 0 : this.smooth - this.neutral;
  }

  /**
   * Inclinación pasada del umbral, de -1 (arriba) a 1 (abajo): 0 hasta el 80 % del umbral y
   * 1 al doble. El modo puntero desplaza la página con esto.
   */
  get level(): number {
    const magnitude = Math.abs(this.delta);
    const start = this.threshold * 0.8;
    const value = Math.min(1, Math.max(0, (magnitude - start) / (this.threshold * 1.2)));
    return this.delta < 0 ? -value : value;
  }

  /** Dirección mientras la mano está inclinada (y ya dio el primer paso). */
  get held(): TiltDirection | null {
    return this.holding?.direction ?? null;
  }

  /** Sin mano: olvida todo, también la posición del medio. */
  reset(): void {
    this.warmup = [];
    this.neutral = null;
    this.smooth = null;
    this.travelledAt = null;
    this.recent = [];
    this.release();
  }

  /** Corta lo que estaba haciendo (otra pose, la mano en movimiento) sin olvidar el medio. */
  release(): void {
    this.pending = null;
    this.holding = null;
    this.inactiveSince = null;
  }

  /**
   * Procesa un cuadro. `active`: la pose permite inclinar (mano abierta o índice) y la mano no
   * se está deslizando. `travelling`: la mano se está trasladando por el cuadro (la posición
   * del medio la acompaña). Devuelve el paso que da en este cuadro, si da uno.
   */
  update(pitch: number | null, t: number, active = true, travelling = false): TiltDirection | null {
    if (pitch === null) {
      this.reset();
      return null;
    }
    // Mediana de los últimos tres cuadros: descarta el salto suelto del modelo.
    this.recent.push(pitch);
    if (this.recent.length > 3) this.recent.shift();
    const steady =
      this.smooth !== null && Math.abs(pitch - this.smooth) > MAX_JUMP
        ? median(this.recent)
        : pitch;
    this.smooth = this.smooth === null ? steady : this.smooth + (steady - this.smooth) * SMOOTH;
    if (this.neutral === null) {
      this.warmup.push(this.smooth);
      if (this.warmup.length >= WARMUP_FRAMES) {
        this.neutral = median(this.warmup);
        this.warmup = [];
      }
      return null;
    }
    if (travelling) this.travelledAt = t;
    if (this.travelledAt !== null && t - this.travelledAt < TRAVEL_SETTLE_MS) {
      // La mano cambió de lugar: el medio es como quedó ahí.
      this.neutral += (this.smooth - this.neutral) * TRAVEL_RATE;
      this.release();
      return null;
    }
    if (!active) {
      // Inclinada, la mano se ve acortada y la pose puede fallar unos cuadros: no se suelta
      // enseguida (si no, bajar "se corta" justo cuando más inclinada está).
      this.inactiveSince ??= t;
      if (!this.holding || t - this.inactiveSince > HOLD_GRACE_MS) this.release();
      return null;
    }
    this.inactiveSince = null;
    const delta = this.smooth - this.neutral;
    const magnitude = Math.abs(delta);
    const direction: TiltDirection = delta > 0 ? "down" : "up";

    if (this.holding) {
      if (magnitude < this.threshold * RELEASE || direction !== this.holding.direction) {
        this.holding = null;
        return null;
      }
      const wait =
        this.holding.repeats === 0
          ? this.repeatDelayMs
          : magnitude >= this.threshold * FAST
            ? this.fastRepeatMs
            : this.repeatMs;
      if (t - this.holding.last < wait) return null;
      this.holding = { direction, last: t, repeats: this.holding.repeats + 1 };
      return direction;
    }

    if (magnitude < this.threshold) {
      this.pending = null;
      // La mano quieta cerca del medio: el medio la sigue despacio (cansancio, postura).
      if (magnitude < this.threshold * ADAPT_ZONE) {
        this.neutral += (this.smooth - this.neutral) * ADAPT_RATE;
      }
      return null;
    }
    const frames = this.pending?.direction === direction ? this.pending.frames + 1 : 1;
    this.pending = { direction, frames };
    if (frames < CONFIRM_FRAMES) return null;
    this.pending = null;
    this.holding = { direction, last: t, repeats: 0 };
    return direction;
  }
}
