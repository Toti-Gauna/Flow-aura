/**
 * Poses de una mano a partir de sus 21 puntos (MediaPipe Hand Landmarker). Coordenadas
 * normalizadas a la imagen de la cámara, sin espejar: x de 0 a 1 de izquierda a derecha de
 * la imagen, y de 0 a 1 de arriba hacia abajo.
 */

export interface Point {
  x: number;
  y: number;
  z?: number;
}

/** Los 21 puntos de una mano, en el orden de MediaPipe. */
export type HandLandmarks = readonly Point[];

/** Índices de MediaPipe que se usan acá. */
export const LANDMARK = {
  wrist: 0,
  thumbTip: 4,
  indexMcp: 5,
  indexPip: 6,
  indexTip: 8,
  middleMcp: 9,
  middlePip: 10,
  middleTip: 12,
  ringMcp: 13,
  ringPip: 14,
  ringTip: 16,
  pinkyMcp: 17,
  pinkyPip: 18,
  pinkyTip: 20,
} as const;

/** Conexiones entre puntos para dibujar el esqueleto de la mano. */
export const HAND_CONNECTIONS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17],
];

/**
 * - `open`: mano abierta (los cuatro dedos estirados): la que desliza.
 * - `pinch`: pulgar e índice juntos: seleccionar.
 * - `fist`: puño: volver.
 * - `point`: solo el índice estirado.
 */
export type Pose = "open" | "pinch" | "fist" | "point" | "none";

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function at(hand: HandLandmarks, index: number): Point {
  return hand[index] ?? { x: 0, y: 0 };
}

/** Tamaño de la mano (muñeca → base del dedo medio): hace las medidas independientes de la distancia a la cámara. */
export function handSize(hand: HandLandmarks): number {
  return distance(at(hand, LANDMARK.wrist), at(hand, LANDMARK.middleMcp)) || 1e-6;
}

/** Centro de la palma: promedio de la muñeca y las bases de los dedos. */
export function palmCenter(hand: HandLandmarks): Point {
  const ids = [
    LANDMARK.wrist,
    LANDMARK.indexMcp,
    LANDMARK.middleMcp,
    LANDMARK.ringMcp,
    LANDMARK.pinkyMcp,
  ];
  const sum = ids.reduce((acc, id) => ({ x: acc.x + at(hand, id).x, y: acc.y + at(hand, id).y }), {
    x: 0,
    y: 0,
  });
  return { x: sum.x / ids.length, y: sum.y / ids.length };
}

/** Un dedo está estirado si su punta queda bastante más lejos de la muñeca que su nudillo medio. */
function extended(hand: HandLandmarks, tip: number, pip: number): boolean {
  const wrist = at(hand, LANDMARK.wrist);
  return distance(wrist, at(hand, tip)) > distance(wrist, at(hand, pip)) * 1.12;
}

function folded(hand: HandLandmarks, tip: number, pip: number): boolean {
  const wrist = at(hand, LANDMARK.wrist);
  return distance(wrist, at(hand, tip)) < distance(wrist, at(hand, pip));
}

const FINGERS = [
  [LANDMARK.indexTip, LANDMARK.indexPip],
  [LANDMARK.middleTip, LANDMARK.middlePip],
  [LANDMARK.ringTip, LANDMARK.ringPip],
  [LANDMARK.pinkyTip, LANDMARK.pinkyPip],
] as const;

/** Pinza: pulgar e índice a menos de este múltiplo del tamaño de la mano. */
export const PINCH_RATIO = 0.32;

export function classifyPose(hand: HandLandmarks): Pose {
  if (hand.length < 21) return "none";
  const size = handSize(hand);
  const stretched = FINGERS.filter(([tip, pip]) => extended(hand, tip, pip)).length;
  const curled = FINGERS.filter(([tip, pip]) => folded(hand, tip, pip)).length;
  if (curled === 4) return "fist";
  const pinchGap = distance(at(hand, LANDMARK.thumbTip), at(hand, LANDMARK.indexTip)) / size;
  if (pinchGap < PINCH_RATIO) return "pinch";
  if (stretched === 4) return "open";
  const [index, ...others] = FINGERS;
  if (
    index &&
    extended(hand, index[0], index[1]) &&
    others.every(([tip, pip]) => folded(hand, tip, pip))
  ) {
    return "point";
  }
  return "none";
}
