import {
  hexToOklch,
  hexToRgb,
  oklabToOklch,
  oklchToHex,
  rgbToHex,
  rgbToOklab,
  deltaE,
  type Oklab,
  type Rgb,
} from "./color";
import { AA_TEXT, ensureContrast } from "./contrast";

/** Tres colores del aura de un título: primario, secundario y acento. */
export type AuraPalette = readonly [string, string, string];

/** Aura de marca, la que se usa cuando no hay arte o no se pudo leer. */
export const DEFAULT_AURA: AuraPalette = ["#00ddb3", "#22d3ee", "#7b5cff"];

/** Fondo contra el que se garantiza el contraste del color primario. */
export const AURA_BACKGROUND = "#07070b";

export interface PixelData {
  data: ArrayLike<number>;
  width: number;
  height: number;
  /** 3 (RGB) o 4 (RGBA). */
  channels: 3 | 4;
}

export interface Swatch {
  hex: string;
  rgb: Rgb;
  lab: Oklab;
  /** Fracción de píxeles (0–1) que representa. */
  population: number;
}

interface Box {
  colors: { key: number; count: number }[];
  population: number;
}

const BITS = 5;
const SHIFT = 8 - BITS;

const channelOf = (key: number, channel: 0 | 1 | 2) =>
  (key >> ((2 - channel) * BITS)) & ((1 << BITS) - 1);

function boxRange(box: Box, channel: 0 | 1 | 2): number {
  let min = Infinity;
  let max = -Infinity;
  for (const { key } of box.colors) {
    const v = channelOf(key, channel);
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return max - min;
}

function splitBox(box: Box): [Box, Box] | null {
  if (box.colors.length < 2) return null;
  const ranges = [boxRange(box, 0), boxRange(box, 1), boxRange(box, 2)] as const;
  const channel = (ranges.indexOf(Math.max(...ranges)) as 0 | 1 | 2) ?? 0;
  const sorted = [...box.colors].sort(
    (x, y) => channelOf(x.key, channel) - channelOf(y.key, channel),
  );
  // Corte en la mediana por población, no por cantidad de colores distintos.
  let acc = 0;
  let cut = 1;
  for (let i = 0; i < sorted.length - 1; i++) {
    acc += sorted[i]?.count ?? 0;
    cut = i + 1;
    if (acc >= box.population / 2) break;
  }
  const left = sorted.slice(0, cut);
  const right = sorted.slice(cut);
  const sum = (list: Box["colors"]) => list.reduce((n, c) => n + c.count, 0);
  return [
    { colors: left, population: sum(left) },
    { colors: right, population: sum(right) },
  ];
}

/**
 * Cuantización median cut sobre un histograma de 15 bits. Ignora píxeles casi
 * transparentes. Devuelve los colores ordenados por población.
 */
export function quantize(pixels: PixelData, maxColors = 16): Swatch[] {
  const { data, channels } = pixels;
  const histogram = new Map<number, number>();
  let total = 0;
  for (let i = 0; i + channels - 1 < data.length; i += channels) {
    if (channels === 4 && (data[i + 3] ?? 0) < 128) continue;
    const r = (data[i] ?? 0) >> SHIFT;
    const g = (data[i + 1] ?? 0) >> SHIFT;
    const b = (data[i + 2] ?? 0) >> SHIFT;
    const key = (r << (2 * BITS)) | (g << BITS) | b;
    histogram.set(key, (histogram.get(key) ?? 0) + 1);
    total++;
  }
  if (total === 0) return [];

  let boxes: Box[] = [
    { colors: [...histogram].map(([key, count]) => ({ key, count })), population: total },
  ];
  while (boxes.length < maxColors) {
    const candidates = boxes
      .map((box, index) => ({
        index,
        weight: box.population * Math.max(boxRange(box, 0), boxRange(box, 1), boxRange(box, 2)),
      }))
      .filter(({ index }) => (boxes[index]?.colors.length ?? 0) > 1)
      .sort((x, y) => y.weight - x.weight);
    const target = candidates[0];
    if (!target || target.weight === 0) break;
    const box = boxes[target.index];
    const halves = box ? splitBox(box) : null;
    if (!halves) break;
    boxes = [...boxes.slice(0, target.index), ...halves, ...boxes.slice(target.index + 1)];
  }

  const scale = (v: number) => (v << SHIFT) + (1 << (SHIFT - 1));
  return boxes
    .filter((box) => box.population > 0)
    .map((box) => {
      let r = 0;
      let g = 0;
      let b = 0;
      for (const { key, count } of box.colors) {
        r += scale(channelOf(key, 0)) * count;
        g += scale(channelOf(key, 1)) * count;
        b += scale(channelOf(key, 2)) * count;
      }
      const rgb: Rgb = [r / box.population, g / box.population, b / box.population];
      return { hex: rgbToHex(rgb), rgb, lab: rgbToOklab(rgb), population: box.population / total };
    })
    .sort((x, y) => y.population - x.population);
}

/**
 * Qué tan buen candidato a aura es un color: importan la superficie que ocupa, que
 * tenga croma (un aura gris no "emana" luz) y que no sea casi negro ni casi blanco.
 */
export function auraScore(swatch: Swatch): number {
  const { l, c } = oklabToOklch(swatch.lab);
  const chroma = Math.min(1, Math.max(0.12, c / 0.16));
  const lightness = l < 0.18 || l > 0.95 ? 0.15 : l < 0.3 ? 0.5 : 1;
  return Math.sqrt(swatch.population) * chroma * lightness;
}

/** Distancia mínima (ΔE OKLab, ya vivificados) para que el aura no sea monocroma. */
const MIN_DISTANCE = 0.1;

/** Por debajo de este croma (OKLCH) un color se considera gris. */
const ACHROMATIC = 0.04;

/**
 * Lleva un color a la zona donde un aura brilla sobre el fondo oscuro: luminosidad
 * media-alta y croma mínimo (salvo que el arte sea realmente acromático).
 */
export function vivify(hex: string): string {
  const color = hexToOklch(hex);
  const l = Math.min(0.8, Math.max(0.6, color.l));
  const c = color.c < ACHROMATIC ? color.c : Math.max(0.13, color.c);
  return oklchToHex({ l, c, h: color.h });
}

/**
 * Elige tres colores vivos y distintos entre sí. La distancia se mide después de
 * vivificar: dos tonos que solo difieren en luminosidad terminarían iguales. Los grises
 * (texto, mezclas) solo entran si el arte entero es acromático. Si el arte no da tres,
 * completa rotando el tono del primario.
 */
export function paletteFromSwatches(swatches: readonly Swatch[]): AuraPalette {
  const ranked = [...swatches].sort((x, y) => auraScore(y) - auraScore(x));
  const chosen: { hex: string; lab: Oklab }[] = [];
  const colorful = ranked.some((swatch) => oklabToOklch(swatch.lab).c >= ACHROMATIC);
  for (const swatch of ranked) {
    if (colorful && oklabToOklch(swatch.lab).c < ACHROMATIC) continue;
    const hex = vivify(swatch.hex);
    const lab = rgbToOklab(hexToRgb(hex));
    if (chosen.every((other) => deltaE(other.lab, lab) >= MIN_DISTANCE)) chosen.push({ hex, lab });
    if (chosen.length === 3) break;
  }
  if (chosen.length === 0) return DEFAULT_AURA;

  const colors = chosen.map((color) => color.hex);
  const base = hexToOklch(colors[0] ?? DEFAULT_AURA[0]);
  const rotations = [48, -48];
  while (colors.length < 3) {
    const rotation = rotations[colors.length - 1] ?? 96;
    colors.push(
      oklchToHex({ l: base.l, c: Math.max(base.c, 0.13), h: (base.h + rotation + 360) % 360 }),
    );
  }
  const [primary, secondary, accent] = colors as [string, string, string];
  // El primario se usa también para texto y foco: debe pasar AA sobre el fondo.
  return [ensureContrast(primary, AURA_BACKGROUND, AA_TEXT), secondary, accent];
}

/** Píxeles → paleta aura. */
export function extractAura(pixels: PixelData): AuraPalette {
  return paletteFromSwatches(quantize(pixels));
}
