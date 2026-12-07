import { CANVAS_MAX } from "../constants";

/**
 * Codec de puntos para la red. El primer par va absoluto y los siguientes como diferencia
 * con el anterior: los deltas de un trazo a mano son chicos (2–3 dígitos en vez de 5), así
 * los lotes ocupan alrededor de un 40 % menos. Las coordenadas son enteros 0…CANVAS_MAX.
 * Cada lote se codifica por separado: si uno se pierde, los siguientes se decodifican igual.
 */

/** [x0, y0, x1, y1, …] absolutos → [x0, y0, dx1, dy1, …]. */
export function encodePoints(points: readonly number[]): number[] {
  const out = new Array<number>(points.length);
  let px = 0;
  let py = 0;
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i]!;
    const y = points[i + 1]!;
    out[i] = x - px;
    out[i + 1] = y - py;
    px = x;
    py = y;
  }
  return out;
}

/**
 * Inversa de `encodePoints`. Devuelve `null` si algún punto cae fuera del lienzo lógico
 * (un mensaje malformado o malicioso nunca llega al tablero).
 */
export function decodePoints(encoded: readonly number[]): number[] | null {
  if (encoded.length % 2 !== 0) return null;
  const out = new Array<number>(encoded.length);
  let x = 0;
  let y = 0;
  for (let i = 0; i < encoded.length; i += 2) {
    x += encoded[i]!;
    y += encoded[i + 1]!;
    if (!inCanvas(x) || !inCanvas(y)) return null;
    out[i] = x;
    out[i + 1] = y;
  }
  return out;
}

function inCanvas(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= CANVAS_MAX;
}
