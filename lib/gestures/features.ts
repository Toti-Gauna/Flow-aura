import { LANDMARK, type HandLandmarks, type Point } from "./pose";

/**
 * Rasgos de una mano para los clasificadores: qué tan estirado está cada dedo y un vector de
 * medidas que no cambia con la posición, el tamaño, el giro ni con que sea la mano izquierda
 * o la derecha. Si llegan los puntos 3D del modelo (`world`, en metros) se usan esos: una
 * mano inclinada hacia la cámara se ve "acortada" en la imagen y los dedos parecen doblados
 * cuando no lo están.
 */

const THUMB = [1, 2, 3, 4] as const;
/** Base, nudillo medio, nudillo de la punta y punta de cada dedo (índice a meñique). */
const FINGER_JOINTS = [
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
] as const;
const TIPS = [4, 8, 12, 16, 20] as const;
const MCPS = [5, 9, 13, 17] as const;

type Vec = readonly [number, number, number];

const vec = (a: Point, b: Point): Vec => [b.x - a.x, b.y - a.y, (b.z ?? 0) - (a.z ?? 0)];
const norm = (v: Vec) => Math.hypot(v[0], v[1], v[2]);
const dist = (a: Point, b: Point) => norm(vec(a, b));

function cosine(a: Vec, b: Vec): number {
  const length = norm(a) * norm(b);
  return length < 1e-9 ? 1 : (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / length;
}

/** 0 hasta `from`, 1 desde `to`, suave en el medio. */
export function smoothstep(value: number, from: number, to: number): number {
  const k = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return k * k * (3 - 2 * k);
}

const ORIGIN: Point = { x: 0, y: 0, z: 0 };
const at = (hand: HandLandmarks, index: number): Point => hand[index] ?? ORIGIN;

/** Los puntos con los que conviene medir: los 3D si están completos; si no, los de la imagen. */
export function measurable(hand: HandLandmarks, world?: HandLandmarks): HandLandmarks {
  return world && world.length >= 21 ? world : hand;
}

/** Tamaño de la mano en 3D (muñeca → base del dedo medio). */
function span(hand: HandLandmarks): number {
  return dist(at(hand, LANDMARK.wrist), at(hand, LANDMARK.middleMcp)) || 1e-6;
}

/** Dedos, en orden: pulgar, índice, medio, anular y meñique. */
export type FingerValues = readonly [number, number, number, number, number];

/**
 * Cuánto está estirado cada dedo, de 0 (doblado) a 1 (derecho). Combina dos señales: qué tan
 * recto está (el ángulo en el nudillo medio) y si la punta queda más lejos de la muñeca que
 * el nudillo. El pulgar, además, tiene que estar separado de la palma.
 */
export function fingerExtension(hand: HandLandmarks, world?: HandLandmarks): FingerValues {
  const points = measurable(hand, world);
  if (points.length < 21) return [0, 0, 0, 0, 0];
  const wrist = at(points, LANDMARK.wrist);
  const fingers = FINGER_JOINTS.map(([mcp, pip, , tip]) => {
    const straight = cosine(
      vec(at(points, mcp), at(points, pip)),
      vec(at(points, pip), at(points, tip)),
    );
    const reach = dist(wrist, at(points, tip)) / (dist(wrist, at(points, pip)) || 1e-6);
    return 0.5 * smoothstep(straight, -0.3, 0.6) + 0.5 * smoothstep(reach, 0.98, 1.14);
  });
  const [, mcp, ip, tip] = THUMB;
  const straight = cosine(
    vec(at(points, mcp), at(points, ip)),
    vec(at(points, ip), at(points, tip)),
  );
  // Separado: la punta queda lejos de la base del índice (pegado a la palma, queda encima).
  const away = dist(at(points, tip), at(points, LANDMARK.indexMcp)) / span(points);
  const thumb = smoothstep(straight, 0.2, 0.8) * smoothstep(away, 0.45, 0.8);
  return [thumb, fingers[0] ?? 0, fingers[1] ?? 0, fingers[2] ?? 0, fingers[3] ?? 0];
}

/** Separación entre las puntas del pulgar y el índice, en tamaños de mano. */
export function pinchGap(hand: HandLandmarks, world?: HandLandmarks): number {
  const points = measurable(hand, world);
  return dist(at(points, LANDMARK.thumbTip), at(points, LANDMARK.indexTip)) / span(points);
}

/** Cantidad de medidas del vector de `handEmbedding`. */
export const EMBEDDING_SIZE = 26;

/**
 * Vector de medidas de la forma de la mano: distancias entre puntas, a la muñeca y a la
 * palma (en tamaños de mano) y qué tan derecho está cada dedo. Solo distancias y ángulos:
 * vale igual con la mano girada, lejos, cerca, o con la otra mano.
 */
export function handEmbedding(hand: HandLandmarks, world?: HandLandmarks): number[] | null {
  const points = measurable(hand, world);
  if (points.length < 21) return null;
  const size = span(points);
  const wrist = at(points, LANDMARK.wrist);
  const palm: Point = {
    x: MCPS.reduce((sum, i) => sum + at(points, i).x, wrist.x) / 5,
    y: MCPS.reduce((sum, i) => sum + at(points, i).y, wrist.y) / 5,
    z: MCPS.reduce((sum, i) => sum + (at(points, i).z ?? 0), wrist.z ?? 0) / 5,
  };
  const out: number[] = [];
  for (const tip of TIPS) out.push(dist(wrist, at(points, tip)) / size);
  for (const tip of TIPS) out.push(dist(palm, at(points, tip)) / size);
  for (const tip of TIPS.slice(1)) out.push(dist(at(points, 4), at(points, tip)) / size);
  for (let i = 1; i < TIPS.length - 1; i++) {
    out.push(dist(at(points, TIPS[i] as number), at(points, TIPS[i + 1] as number)) / size);
  }
  for (const [mcp, pip, , tip] of FINGER_JOINTS) {
    out.push(cosine(vec(at(points, mcp), at(points, pip)), vec(at(points, pip), at(points, tip))));
  }
  for (const [mcp, pip] of FINGER_JOINTS) {
    out.push(cosine(vec(wrist, at(points, mcp)), vec(at(points, mcp), at(points, pip))));
  }
  out.push(cosine(vec(at(points, 2), at(points, 3)), vec(at(points, 3), at(points, 4))));
  return out;
}

/**
 * La mano se sale del cuadro: algún punto de la palma quedó pegado al borde de la imagen (o
 * afuera). Ahí el modelo adivina los puntos que no ve y lo que mide deja de ser confiable.
 */
export function nearFrameEdge(hand: HandLandmarks, margin = 0.035): boolean {
  for (const index of [LANDMARK.wrist, ...MCPS]) {
    const point = hand[index];
    if (!point) return true;
    if (point.x < margin || point.x > 1 - margin || point.y < margin || point.y > 1 - margin) {
      return true;
    }
  }
  return false;
}
