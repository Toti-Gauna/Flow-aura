import type { HandLandmarks, Point } from "@/lib/gestures";

export type Shape = readonly [boolean, boolean, boolean, boolean, boolean];

export interface HandSpec {
  /** Dedos estirados: pulgar, índice, medio, anular, meñique. */
  up?: Shape;
  pinch?: boolean;
  x?: number;
  y?: number;
  size?: number;
  /** Grados de cabeceo: las puntas van hacia la cámara (la mano se ve acortada). */
  pitch?: number;
  /** Giro en el plano de la imagen (grados). */
  roll?: number;
  /** Ruido determinista en cada punto (en tamaños de mano). */
  noise?: number;
  seed?: number;
}

/** Mano sintética en 3D: la base del dedo medio en (x, y) y la muñeca un tamaño más abajo. */
export function hand({
  up = [true, true, true, true, true],
  pinch = false,
  x = 0.5,
  y = 0.5,
  size = 0.1,
  pitch = 0,
  roll = 0,
  noise = 0,
  seed = 1,
}: HandSpec = {}): HandLandmarks {
  const local: [number, number][] = up[0]
    ? [
        [0, 1],
        [-0.4, 0.7],
        [-0.7, 0.5],
        [-0.95, 0.3],
        [-1.2, 0.1],
      ]
    : [
        [0, 1],
        [-0.4, 0.7],
        [-0.55, 0.5],
        [-0.5, 0.3],
        [-0.3, 0.2],
      ];
  const mcps: [number, number][] = [
    [-0.35, 0.05],
    [0, 0],
    [0.3, 0.05],
    [0.55, 0.15],
  ];
  mcps.forEach(([mx, my], i) => {
    const out = up[i + 1];
    local.push(
      [mx, my],
      [mx, my + (out ? -0.5 : -0.35)],
      [mx, my + (out ? -0.8 : -0.1)],
      [mx, my + (out ? -1.05 : 0.25)],
    );
  });
  if (pinch) {
    // El índice se dobla hacia el pulgar y se tocan las puntas.
    local[4] = [-0.55, -0.2];
    local[3] = [-0.65, 0.1];
    local[7] = [-0.5, -0.4];
    local[8] = [-0.56, -0.22];
  }
  let state = seed;
  const random = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296 - 0.5;
  };
  const p = (pitch * Math.PI) / 180;
  const r = (roll * Math.PI) / 180;
  return local.map(([lx, ly]): Point => {
    const dx = lx + random() * noise;
    const dy = ly - 1 + random() * noise;
    // Cabeceo sobre la muñeca y después giro en el plano de la imagen.
    const py = dy * Math.cos(p);
    const pz = dy * Math.sin(p);
    return {
      x: x + (dx * Math.cos(r) - py * Math.sin(r)) * size,
      y: y + (dx * Math.sin(r) + py * Math.cos(r) + 1) * size,
      z: pz * size,
    };
  });
}
