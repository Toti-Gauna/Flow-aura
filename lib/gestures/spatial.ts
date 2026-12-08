import type { Direction } from "./tracker";

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const center = (box: Box) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

/** Solapamiento de dos intervalos (0 si no se tocan). */
function overlap(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

/**
 * Navegación espacial por geometría (la que usan los gestos fuera de TV): entre los
 * candidatos que quedan del lado pedido, el más cercano en esa dirección, castigando el
 * desvío lateral. Los que se solapan en el eje cruzado (la misma fila o columna) no pagan
 * desvío. Devuelve el índice del elegido o -1.
 */
export function pickInDirection(
  from: Box,
  candidates: readonly Box[],
  direction: Direction,
): number {
  const origin = center(from);
  const horizontal = direction === "left" || direction === "right";
  const sign = direction === "right" || direction === "down" ? 1 : -1;
  let best = -1;
  let bestScore = Infinity;
  candidates.forEach((box, index) => {
    const target = center(box);
    const along = horizontal ? (target.x - origin.x) * sign : (target.y - origin.y) * sign;
    if (along <= 1) return;
    // Distancia de borde a borde en la dirección pedida (0 si se superponen).
    const gap = horizontal
      ? sign > 0
        ? box.left - (from.left + from.width)
        : from.left - (box.left + box.width)
      : sign > 0
        ? box.top - (from.top + from.height)
        : from.top - (box.top + box.height);
    const shared = horizontal
      ? overlap(from.top, from.top + from.height, box.top, box.top + box.height)
      : overlap(from.left, from.left + from.width, box.left, box.left + box.width);
    const drift =
      shared > 0 ? 0 : horizontal ? Math.abs(target.y - origin.y) : Math.abs(target.x - origin.x);
    const score = Math.max(0, gap) + along * 0.1 + drift * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  });
  return best;
}
