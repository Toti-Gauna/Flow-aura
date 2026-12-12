/**
 * Controles de calidad de un cuadro antes de usarlo: una sola cara, de buen tamaño, centrada,
 * con luz y quieta. Puro: recibe números, no imágenes.
 */

/** Rectángulo de la cara en la imagen, de 0 a 1 (sin espejar). */
export interface FaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type FaceIssue =
  "none" | "many" | "far" | "close" | "off-centre" | "dark" | "moving" | "unclear";

export interface FaceReading {
  /** La cara más grande, o `null` si no hay. */
  box: FaceBox | null;
  /** Otras caras en la imagen. */
  others?: number;
  /** Confianza del detector (0–1). */
  score?: number;
  /** Brillo medio de la imagen (0–255), si se midió. */
  brightness?: number | null;
  /** El rectángulo del cuadro anterior, para saber si se está moviendo. */
  previous?: FaceBox | null;
}

export interface QualityLimits {
  minHeight: number;
  maxHeight: number;
  /** Margen del centro de la cara contra los bordes (0–0,5). */
  margin: number;
  minBrightness: number;
  /** Cuánto se puede correr el centro entre dos cuadros (fracción de la imagen). */
  maxShift: number;
  /** Cuánto puede cambiar el tamaño entre dos cuadros (fracción). */
  maxResize: number;
  minScore: number;
}

/** Para desbloquear: tolerante con el tamaño, la cara se mueve (hay que girar). */
export const UNLOCK_LIMITS: QualityLimits = {
  minHeight: 0.2,
  maxHeight: 0.95,
  margin: 0.12,
  minBrightness: 38,
  maxShift: 1,
  maxResize: 1,
  minScore: 0.5,
};

/** Para registrar: más grande, más quieta y con más confianza. */
export const ENROLL_LIMITS: QualityLimits = {
  minHeight: 0.28,
  maxHeight: 0.9,
  margin: 0.2,
  minBrightness: 48,
  maxShift: 0.035,
  maxResize: 0.12,
  minScore: 0.6,
};

/** El primer problema del cuadro, o `null` si sirve. */
export function assessFace(
  reading: FaceReading,
  limits: QualityLimits = UNLOCK_LIMITS,
): FaceIssue | null {
  const { box, others = 0, score, brightness, previous } = reading;
  if (typeof brightness === "number" && brightness < limits.minBrightness) return "dark";
  if (!box) return "none";
  if (others > 0) return "many";
  if (box.height < limits.minHeight) return "far";
  if (box.height > limits.maxHeight) return "close";
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  if (
    cx < limits.margin ||
    cx > 1 - limits.margin ||
    cy < limits.margin ||
    cy > 1 - limits.margin
  ) {
    return "off-centre";
  }
  if (typeof score === "number" && score < limits.minScore) return "unclear";
  if (previous) {
    const shift = Math.hypot(
      cx - (previous.x + previous.width / 2),
      cy - (previous.y + previous.height / 2),
    );
    const resize = Math.abs(box.height - previous.height) / Math.max(previous.height, 1e-6);
    if (shift > limits.maxShift || resize > limits.maxResize) return "moving";
  }
  return null;
}
