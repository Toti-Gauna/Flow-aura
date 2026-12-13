/**
 * Cuentas con descriptores de rostro: 128 números que resumen una cara (los calcula la red
 * de reconocimiento de face-api). Dos fotos de la misma persona quedan cerca (distancia
 * euclídea chica) y las de personas distintas, lejos. Todo acá es puro: sin cámara ni modelo.
 */

export type Descriptor = ArrayLike<number>;

/** Largo del descriptor de face-api. */
export const DESCRIPTOR_LENGTH = 128;

/**
 * Distancia máxima para decir "es la misma persona". face-api sugiere 0,6; acá es más
 * estricto. Medido con las fotos de prueba (docs/BIOMETRICS.md): la misma persona en tomas
 * distintas queda entre 0,1 y 0,25, y entre 190 pares de personas distintas el más parecido
 * dio 0,49 (17 pares por debajo de 0,6). Con 0,45 algún día va a haber que repetir el
 * intento o usar el PIN, pero una cara ajena queda afuera con más margen.
 */
export const MATCH_THRESHOLD = 0.45;

/** Cuadros seguidos que tienen que coincidir para dar por buena la cara. */
export const MATCH_FRAMES = 3;

/** Un descriptor usable: del largo esperado, todo números finitos y no todo ceros. */
export function isDescriptor(value: unknown, length = DESCRIPTOR_LENGTH): value is Descriptor {
  if (!value || typeof value !== "object") return false;
  const list = value as ArrayLike<unknown>;
  if (typeof list.length !== "number" || list.length !== length) return false;
  let energy = 0;
  for (let i = 0; i < length; i += 1) {
    const item = list[i];
    if (typeof item !== "number" || !Number.isFinite(item)) return false;
    energy += item * item;
  }
  return energy > 0;
}

/** Distancia euclídea. Con largos distintos (o vacíos) no hay comparación: infinito. */
export function euclideanDistance(a: Descriptor, b: Descriptor): number {
  if (a.length !== b.length || a.length === 0) return Number.POSITIVE_INFINITY;
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    const diff = (a[i] as number) - (b[i] as number);
    sum += diff * diff;
  }
  const distance = Math.sqrt(sum);
  return Number.isFinite(distance) ? distance : Number.POSITIVE_INFINITY;
}

/** Promedio componente a componente. `null` sin descriptores o con largos distintos. */
export function meanDescriptor(descriptors: readonly Descriptor[]): number[] | null {
  const first = descriptors[0];
  if (!first || first.length === 0) return null;
  const mean = new Array<number>(first.length).fill(0);
  for (const descriptor of descriptors) {
    if (descriptor.length !== first.length) return null;
    for (let i = 0; i < first.length; i += 1)
      mean[i] = (mean[i] as number) + (descriptor[i] as number);
  }
  return mean.map((value) => value / descriptors.length);
}

/** Lleva el descriptor a largo 1 (norma L2). El vector nulo queda como está. */
export function normalizeDescriptor(descriptor: Descriptor): number[] {
  let sum = 0;
  for (let i = 0; i < descriptor.length; i += 1) sum += (descriptor[i] as number) ** 2;
  const norm = Math.sqrt(sum);
  const values = Array.from(descriptor);
  return norm > 0 ? values.map((value) => value / norm) : values;
}

/** Para guardar: números comunes con 5 decimales (el modelo no da más precisión útil). */
export function roundDescriptor(descriptor: Descriptor): number[] {
  return Array.from(descriptor, (value) => Math.round(value * 1e5) / 1e5);
}

export interface FaceMatch {
  /** Distancia al descriptor guardado más cercano (infinito si no hay ninguno válido). */
  distance: number;
  /** Índice de ese descriptor, o -1. */
  index: number;
  matched: boolean;
}

/**
 * Compara una cara con las guardadas al registrarse (de frente y apenas de costado): vale la
 * más cercana. Sin descriptores guardados, o con uno inválido en la cámara, nunca coincide.
 */
export function matchDescriptor(
  probe: Descriptor,
  enrolled: readonly Descriptor[],
  threshold = MATCH_THRESHOLD,
): FaceMatch {
  let distance = Number.POSITIVE_INFINITY;
  let index = -1;
  if (isDescriptor(probe, probe.length)) {
    enrolled.forEach((descriptor, i) => {
      const next = euclideanDistance(probe, descriptor);
      if (next < distance) {
        distance = next;
        index = i;
      }
    });
  }
  return { distance, index, matched: distance <= threshold };
}

/**
 * Qué tan parecidas son entre sí las capturas del registro: la mayor distancia entre dos.
 * Si pasa del umbral, no son todas de la misma persona (o salieron mal) y no se guardan.
 */
export function descriptorSpread(descriptors: readonly Descriptor[]): number {
  let spread = 0;
  for (let i = 0; i < descriptors.length; i += 1) {
    for (let j = i + 1; j < descriptors.length; j += 1) {
      spread = Math.max(
        spread,
        euclideanDistance(descriptors[i] as Descriptor, descriptors[j] as Descriptor),
      );
    }
  }
  return spread;
}

export interface MatchStreak {
  /** Coincidencias seguidas hasta ahora. */
  count: number;
  /** Ya hubo `frames` coincidencias seguidas. */
  confirmed: boolean;
}

export const EMPTY_STREAK: MatchStreak = { count: 0, confirmed: false };

/**
 * Acuerdo entre cuadros seguidos: una sola coincidencia suelta no alcanza, y un cuadro que
 * no coincide vuelve la cuenta a cero.
 */
export function advanceStreak(
  streak: MatchStreak,
  matched: boolean,
  frames = MATCH_FRAMES,
): MatchStreak {
  if (!matched) return EMPTY_STREAK;
  const count = streak.count + 1;
  return { count, confirmed: count >= frames };
}
