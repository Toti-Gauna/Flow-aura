import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

import { classifyPose } from "./classifier";
import { LANDMARK, palmCenter, type HandLandmarks, type Point, type Pose } from "./pose";

/**
 * Sandbox de gestos: juegos y juguetes para las manos. Acá vive la lógica pura (qué pasa con
 * cada cuadro), en píxeles de la pantalla; components/gestures/sandbox la dibuja.
 */

export type SandboxActivity = "paint" | "bubbles" | "aura" | "sound";

export const SANDBOX_ACTIVITIES: readonly SandboxActivity[] = ["paint", "bubbles", "aura", "sound"];

/** Una mano ya llevada a la pantalla (espejada, px). */
export interface ScreenHand {
  /** Los 21 puntos en px. */
  points: Point[];
  pose: Pose;
  /** Centro de la palma (px). */
  palm: Point;
  /** Entre la punta del pulgar y la del índice: donde "agarra" la pinza (px). */
  pinch: Point;
  /** Tamaño de la mano en px (muñeca → base del dedo medio). */
  size: number;
}

/**
 * Lleva un punto de la imagen de la cámara (0–1, sin espejar) a la pantalla, como la imagen
 * con `object-fit: cover` espejada: así el dibujo cae justo sobre la mano del video.
 */
export function coverPoint(point: Point, aspect: number, width: number, height: number): Point {
  const ratio = aspect > 0 && Number.isFinite(aspect) ? aspect : 4 / 3;
  const shownWidth = Math.max(width, height * ratio);
  const shownHeight = Math.max(height, width / ratio);
  return {
    x: (width - shownWidth) / 2 + (1 - point.x) * shownWidth,
    y: (height - shownHeight) / 2 + point.y * shownHeight,
  };
}

/** Las manos del cuadro, en px de la pantalla. */
export function toScreenHands(
  hands: readonly HandLandmarks[],
  aspect: number,
  width: number,
  height: number,
): ScreenHand[] {
  return hands
    .filter((hand) => hand.length >= 21)
    .map((hand) => {
      const points = hand.map((point) => coverPoint(point, aspect, width, height));
      const at = (index: number) => points[index] ?? { x: 0, y: 0 };
      const thumb = at(LANDMARK.thumbTip);
      const index = at(LANDMARK.indexTip);
      return {
        points,
        pose: classifyPose(hand),
        palm: coverPoint(palmCenter(hand), aspect, width, height),
        pinch: { x: (thumb.x + index.x) / 2, y: (thumb.y + index.y) / 2 },
        size: Math.hypot(
          at(LANDMARK.middleMcp).x - at(LANDMARK.wrist).x,
          at(LANDMARK.middleMcp).y - at(LANDMARK.wrist).y,
        ),
      };
    });
}

export const FINGERTIPS = [
  LANDMARK.thumbTip,
  LANDMARK.indexTip,
  LANDMARK.middleTip,
  LANDMARK.ringTip,
  LANDMARK.pinkyTip,
] as const;

/** Generador pseudoaleatorio con semilla (mulberry32): las pruebas se repiten igual. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── Pintar en el aire ─────────────────────────────────────────────────────────────────── */

export interface Stroke {
  color: string;
  width: number;
  points: Point[];
}

/** Colores para pintar (`rainbow` cambia de color mientras se pinta). */
export const PAINT_COLORS = ["#00ddb3", "#22d3ee", "#7b5cff", "#e040fb", "#ffb547", "#ffffff"];
export type PaintColor = (typeof PAINT_COLORS)[number] | "rainbow";

/** Tope de puntos en la pizarra: las trazas más viejas se borran. */
const MAX_POINTS = 8000;
/** Distancia mínima entre puntos de una traza (px). */
const MIN_STEP = 2.5;
/** Aplauso: las palmas se juntan a menos de esto (fracción del ancho de la pantalla)… */
const CLAP_NEAR = 0.09;
/** …después de haber estado separadas más que esto, hace poco. */
const CLAP_FAR = 0.22;
const CLAP_MS = 700;

/**
 * La pizarra: con la pinza se pinta (cada mano su traza) y al soltarla se levanta el
 * pincel. Aplaudir (las dos palmas abiertas que se juntan) borra todo.
 */
export class PaintBoard {
  strokes: Stroke[] = [];
  color: PaintColor = "rainbow";
  private open: (Stroke | null)[] = [null, null];
  private apart = -Infinity;

  constructor(private readonly brush = 7) {}

  clear(): void {
    this.strokes = [];
    this.open = [null, null];
  }

  /** Color de la traza que empieza ahora. */
  private colorAt(t: number): string {
    return this.color === "rainbow" ? `hsl(${Math.round((t / 18) % 360)} 95% 62%)` : this.color;
  }

  /** Procesa un cuadro. Devuelve `"clear"` si un aplauso borró la pizarra. */
  update(hands: readonly ScreenHand[], t: number, width: number): "clear" | null {
    const [a, b] = hands;
    if (a && b && a.pose === "open" && b.pose === "open") {
      const gap = Math.hypot(a.palm.x - b.palm.x, a.palm.y - b.palm.y) / Math.max(1, width);
      if (gap > CLAP_FAR) this.apart = t;
      else if (gap < CLAP_NEAR && t - this.apart < CLAP_MS) {
        this.apart = -Infinity;
        this.clear();
        return "clear";
      }
    }
    for (let i = 0; i < 2; i++) {
      const hand = hands[i];
      if (!hand || hand.pose !== "pinch") {
        this.open[i] = null;
        continue;
      }
      let stroke = this.open[i];
      if (!stroke) {
        stroke = { color: this.colorAt(t), width: this.brush, points: [] };
        this.open[i] = stroke;
        this.strokes.push(stroke);
      } else if (this.color === "rainbow" && stroke.points.length > 24) {
        // El arcoíris cambia de color de a tramos: una traza nueva que sigue a la anterior.
        const last = stroke.points[stroke.points.length - 1];
        stroke = { color: this.colorAt(t), width: this.brush, points: last ? [last] : [] };
        this.open[i] = stroke;
        this.strokes.push(stroke);
      }
      const last = stroke.points[stroke.points.length - 1];
      if (!last || Math.hypot(hand.pinch.x - last.x, hand.pinch.y - last.y) >= MIN_STEP) {
        stroke.points.push({ x: hand.pinch.x, y: hand.pinch.y });
      }
    }
    let total = this.strokes.reduce((sum, stroke) => sum + stroke.points.length, 0);
    while (total > MAX_POINTS && this.strokes.length > 1) {
      total -= this.strokes.shift()?.points.length ?? 0;
    }
    return null;
  }

  get pointCount(): number {
    return this.strokes.reduce((sum, stroke) => sum + stroke.points.length, 0);
  }
}

/* ── Burbujas ──────────────────────────────────────────────────────────────────────────── */

export interface Bubble {
  id: number;
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
  hue: number;
}

export interface Pop {
  x: number;
  y: number;
  r: number;
  hue: number;
  combo: number;
}

/** Ventana para encadenar burbujas (combo), en ms. */
const COMBO_MS = 1200;

/**
 * Burbujas que suben desde abajo; se revientan tocándolas con la punta de cualquier dedo.
 * Encadenar varias seguidas suma combo (cada una vale más).
 */
export class BubbleField {
  bubbles: Bubble[] = [];
  score = 0;
  combo = 0;
  private nextId = 1;
  private spawnIn = 0;
  private lastPop = -Infinity;
  private readonly random: () => number;

  constructor(
    private width: number,
    private height: number,
    seed = 7,
  ) {
    this.random = seeded(seed);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  private spawn(): void {
    const r = 22 + this.random() * 34;
    this.bubbles.push({
      id: this.nextId++,
      x: r + this.random() * Math.max(1, this.width - 2 * r),
      y: this.height + r,
      r,
      speed: 55 + this.random() * 70,
      phase: this.random() * Math.PI * 2,
      hue: 160 + this.random() * 160,
    });
  }

  /** Avanza `dt` segundos y revienta las que toca algún dedo. Devuelve las reventadas. */
  step(dt: number, t: number, hands: readonly ScreenHand[]): Pop[] {
    this.spawnIn -= dt;
    const cap = Math.round(6 + (this.width * this.height) / 90_000);
    if (this.spawnIn <= 0 && this.bubbles.length < cap) {
      this.spawn();
      this.spawnIn = 0.35 + this.random() * 0.5;
    }
    const tips = hands.flatMap((hand) => FINGERTIPS.map((index) => hand.points[index]));
    const pops: Pop[] = [];
    this.bubbles = this.bubbles.filter((bubble) => {
      bubble.y -= bubble.speed * dt;
      bubble.x += Math.sin(t / 600 + bubble.phase) * 18 * dt;
      if (bubble.y < -bubble.r) return false;
      const hit = tips.some(
        (tip) => tip && Math.hypot(tip.x - bubble.x, tip.y - bubble.y) <= bubble.r + 6,
      );
      if (!hit) return true;
      this.combo = t - this.lastPop <= COMBO_MS ? this.combo + 1 : 1;
      this.lastPop = t;
      this.score += Math.min(this.combo, 5);
      pops.push({ x: bubble.x, y: bubble.y, r: bubble.r, hue: bubble.hue, combo: this.combo });
      return false;
    });
    if (t - this.lastPop > COMBO_MS) this.combo = 0;
    return pops;
  }
}

/* ── Aura (partículas) ─────────────────────────────────────────────────────────────────── */

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hue: number;
}

/**
 * Un campo de partículas que fluye solo; la mano abierta las aparta y la pinza las atrae y
 * las hace girar alrededor (un remolino).
 */
export class AuraField {
  particles: Particle[];
  private readonly random: () => number;

  constructor(
    private width: number,
    private height: number,
    count = 600,
    seed = 11,
  ) {
    this.random = seeded(seed);
    this.particles = Array.from({ length: count }, () => ({
      x: this.random() * width,
      y: this.random() * height,
      vx: 0,
      vy: 0,
      hue: 150 + this.random() * 170,
    }));
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  step(dt: number, t: number, hands: readonly ScreenHand[]): void {
    const scale = Math.min(this.width, this.height);
    for (const p of this.particles) {
      // Flujo suave (sin ruido real: senos cruzados que cambian con el tiempo).
      const angle =
        Math.sin(p.x / 190 + t / 4200) + Math.cos(p.y / 170 - t / 5100) + Math.sin(t / 9000);
      let ax = Math.cos(angle * Math.PI) * 30;
      let ay = Math.sin(angle * Math.PI) * 30;
      for (const hand of hands) {
        const target = hand.pose === "pinch" ? hand.pinch : hand.palm;
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const d = Math.max(12, Math.hypot(dx, dy));
        const reach = scale * (hand.pose === "pinch" ? 0.45 : 0.22);
        if (d > reach) continue;
        const k = 1 - d / reach;
        if (hand.pose === "pinch") {
          // Atrae y gira alrededor.
          ax += (dx / d) * 900 * k - (dy / d) * 700 * k;
          ay += (dy / d) * 900 * k + (dx / d) * 700 * k;
        } else if (hand.pose !== "fist") {
          ax -= (dx / d) * 1600 * k;
          ay -= (dy / d) * 1600 * k;
        }
      }
      p.vx = (p.vx + ax * dt) * 0.94;
      p.vy = (p.vy + ay * dt) * 0.94;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // Del otro lado de la pantalla, como un toro.
      if (p.x < 0) p.x += this.width;
      else if (p.x > this.width) p.x -= this.width;
      if (p.y < 0) p.y += this.height;
      else if (p.y > this.height) p.y -= this.height;
    }
  }
}

/* ── Sonido (theremin) ─────────────────────────────────────────────────────────────────── */

/** Escala pentatónica menor de La en dos octavas (semitonos desde La 3, 220 Hz). */
export const PENTATONIC = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24] as const;
/** Nombres de las notas desde La: en español, solfeo; en inglés, letras. */
const NOTE_NAMES: Record<Locale, readonly string[]> = {
  es: ["La", "La♯", "Si", "Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯"],
  en: ["A", "A♯", "B", "C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯"],
};

/** Nota para una altura de la pantalla (0 arriba, 1 abajo): más alto, más agudo. */
export function noteFor(y01: number): number {
  const position = Math.min(1, Math.max(0, 1 - y01));
  const index = Math.min(PENTATONIC.length - 1, Math.floor(position * PENTATONIC.length));
  return PENTATONIC[index] ?? 0;
}

export function frequency(semitones: number): number {
  return 220 * 2 ** (semitones / 12);
}

export function noteName(semitones: number, locale: Locale = DEFAULT_LOCALE): string {
  const octave = 3 + Math.floor((semitones + 9) / 12);
  const names = NOTE_NAMES[locale];
  return `${names[((semitones % 12) + 12) % 12] ?? names[0]}${octave}`;
}

/** Volumen de una mano: abierta suena, a medio cerrar más bajo, el puño la calla. */
export function voiceGain(pose: Pose): number {
  return pose === "open"
    ? 1
    : pose === "point" || pose === "none"
      ? 0.55
      : pose === "pinch"
        ? 0.3
        : 0;
}
