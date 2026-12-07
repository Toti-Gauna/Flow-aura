import { CANVAS_MAX } from "../constants";

/**
 * Geometría del trazo, compartida por el celular y la TV para que el dibujo sea idéntico en
 * cualquier pantalla. Todo se expresa en el lienzo lógico (0…CANVAS_MAX en cada eje) y se
 * escala al tamaño real del canvas solo al pintar.
 */

export type BrushSize = 1 | 2 | 3;
export type StrokeTool = "pen" | "eraser";

/** Grosor base como fracción del ancho del lienzo. */
export const BRUSH_WIDTH_RATIO: Record<BrushSize, number> = { 1: 0.005, 2: 0.011, 3: 0.022 };
export const ERASER_SCALE = 2.4;

/** Distancia mínima entre puntos registrados (≈ 0,1 % del ancho): filtra el temblor. */
export const MIN_POINT_DISTANCE = 32;

/** Rango del grosor según la velocidad: lento engorda, rápido afina (como la tinta). */
const SPEED_MIN_SCALE = 0.55;
const SPEED_MAX_SCALE = 1.2;
/** Un salto de 3 % del lienzo entre muestras se considera trazo rápido. */
const FAST_SEGMENT = CANVAS_MAX * 0.03;
/** Suavizado del grosor entre segmentos (0 = fijo, 1 = sin suavizar). */
const WIDTH_EASING = 0.35;

export function baseWidth(tool: StrokeTool, size: BrushSize, canvasWidthPx: number): number {
  const width = BRUSH_WIDTH_RATIO[size] * canvasWidthPx;
  return tool === "eraser" ? width * ERASER_SCALE : width;
}

/**
 * Grosor del segmento siguiente según su largo (la velocidad, porque las muestras llegan a
 * ritmo constante). Es determinista: dado el mismo trazo, el celular y la TV pintan igual.
 */
export function nextWidth(previous: number | null, segmentLength: number, base: number): number {
  const t = Math.min(1, segmentLength / FAST_SEGMENT);
  const target = base * (SPEED_MAX_SCALE - (SPEED_MAX_SCALE - SPEED_MIN_SCALE) * t);
  return previous === null ? target : previous + (target - previous) * WIDTH_EASING;
}

export function distance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

/** Coordenada de pantalla → lienzo lógico, recortada a los bordes. */
export function toLogical(value: number, origin: number, size: number): number {
  if (size <= 0) return 0;
  const ratio = (value - origin) / size;
  return Math.round(Math.min(1, Math.max(0, ratio)) * CANVAS_MAX);
}

/** Lienzo lógico → píxeles del canvas. */
export function toPixel(value: number, sizePx: number): number {
  return (value / CANVAS_MAX) * sizePx;
}
