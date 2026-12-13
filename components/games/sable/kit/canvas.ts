"use client";

/**
 * Kit de lienzo 2D de los juegos con sensor que se dibujan en un `<canvas>` (Sable, Arquero,
 * Ritmo, Esquive, Guantes, Globos). Vive en la carpeta de Sable porque es el primero que lo
 * usó; si el kit de `components/games/motion` lo adopta, se muda ahí sin cambios.
 *
 * - `useScene(crear, opciones)`: un solo bucle `requestAnimationFrame` por juego, que corre
 *   solo en la cuenta regresiva y jugando; en pausa o en los carteles dibuja un cuadro y para.
 *   El lienzo usa `devicePixelRatio` con tope de 2.
 * - `glowSprite`, `Particles`, `Ribbon`, `Popups`: luz aditiva sin crear objetos por cuadro.
 * - `Impact`: la respuesta a un golpe que comparten todos los juegos (destello de luz, temblor
 *   de cámara, un instante de pausa y ondas). Con movimiento reducido queda solo un destello
 *   tenue.
 * - `namedImage(nombre, …)`: textura 2D por nombre, generada en un canvas y reemplazable por
 *   `public/textures/<nombre>.webp` si `public/textures/manifest.json` la lista.
 */
import { useEffect, useRef, type RefObject } from "react";

import { useMotionGame, type MotionGame } from "@/components/games/motion/motion-stage";

export interface Surface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** Tamaño en px de CSS (el contexto ya está escalado por `dpr`). */
  w: number;
  h: number;
  dpr: number;
  /** Familia tipográfica de títulos, para `ctx.font`. */
  font: string;
}

export interface Scene<O> {
  /** El lienzo cambió de tamaño (y al montar). */
  resize(surface: Surface): void;
  /** Partida nueva. */
  reset(game: MotionGame, options: O): void;
  /** Un cuadro: `dt` en segundos (0 si es un cuadro quieto). Simular solo si `game.playing`. */
  frame(surface: Surface, dt: number, now: number, game: MotionGame, options: O): void;
  dispose?(): void;
}

const MAX_DPR = 2;
const MAX_DT = 0.05;

/** Monta la escena en un `<canvas>` y la anima mientras se juega. */
export function useScene<O, T extends Scene<O>>(
  create: () => T,
  options: O,
): { canvasRef: RefObject<HTMLCanvasElement | null>; scene: RefObject<T | null> } {
  const game = useMotionGame();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scene = useRef<T | null>(null);
  const surface = useRef<Surface | null>(null);
  const live = useRef({ game, options, create });
  useEffect(() => {
    live.current = { game, options, create };
  });

  const animate = game.phase === "countdown" || game.phase === "playing";

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;
    const s: Surface = {
      canvas,
      ctx,
      w: 1,
      h: 1,
      dpr: 1,
      font: getComputedStyle(canvas).fontFamily || "sans-serif",
    };
    surface.current = s;
    const made = live.current.create();
    scene.current = made;
    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      s.dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      s.w = Math.max(1, rect.width);
      s.h = Math.max(1, rect.height);
      canvas.width = Math.round(s.w * s.dpr);
      canvas.height = Math.round(s.h * s.dpr);
      made.resize(s);
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      made.frame(s, 0, performance.now(), live.current.game, live.current.options);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      made.dispose?.();
      scene.current = null;
      surface.current = null;
    };
  }, []);

  const { run } = game;
  useEffect(() => {
    scene.current?.reset(live.current.game, live.current.options);
  }, [run]);

  useEffect(() => {
    const s = surface.current;
    const made = scene.current;
    if (!s || !made) return;
    if (!animate) {
      s.ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      made.frame(s, 0, performance.now(), live.current.game, live.current.options);
      return;
    }
    let handle = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
      last = now;
      s.ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      made.frame(s, dt, now, live.current.game, live.current.options);
      handle = requestAnimationFrame(loop);
    };
    handle = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(handle);
  }, [animate, game.phase]);

  return { canvasRef, scene };
}

export const CANVAS_CLASS = "absolute inset-0 block size-full font-display";

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

const glows = new Map<string, HTMLCanvasElement>();

/**
 * Destello radial (núcleo claro → color → transparente) para dibujar con mezcla aditiva.
 * `rgb` es "r,g,b". Se guarda por color: pedirlo en cada cuadro no crea nada.
 */
export function glowSprite(rgb: string, core = 0.12): HTMLCanvasElement {
  const key = `${rgb}|${core}`;
  let sprite = glows.get(key);
  if (!sprite) {
    const size = 128;
    sprite = makeCanvas(size, size);
    const ctx = sprite.getContext("2d")!;
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,255,255,0.95)");
    gradient.addColorStop(core, `rgba(${rgb},0.85)`);
    gradient.addColorStop(0.45, `rgba(${rgb},0.22)`);
    gradient.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    glows.set(key, sprite);
  }
  return sprite;
}

/** Dibuja un sprite centrado en (x, y) con radio `r`. */
export function stamp(
  ctx: CanvasRenderingContext2D,
  sprite: CanvasImageSource,
  x: number,
  y: number,
  r: number,
  alpha = 1,
): void {
  if (alpha <= 0.003 || r <= 0) return;
  ctx.globalAlpha = alpha > 1 ? 1 : alpha;
  ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
}

/** Partículas de luz en arreglos fijos: nada se crea al emitir ni al dibujar. */
export class Particles {
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly life: Float32Array;
  private readonly span: Float32Array;
  private readonly size: Float32Array;
  private readonly kind: Uint8Array;
  private next = 0;

  constructor(private readonly capacity = 400) {
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.span = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
    this.kind = new Uint8Array(capacity);
  }

  clear(): void {
    this.life.fill(0);
  }

  spawn(x: number, y: number, vx: number, vy: number, life: number, size: number, kind = 0): void {
    const i = this.next;
    this.next = (i + 1) % this.capacity;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = life;
    this.span[i] = life;
    this.size[i] = size;
    this.kind[i] = kind;
  }

  /** Estallido en todas las direcciones. */
  burst(
    x: number,
    y: number,
    count: number,
    speed: number,
    life: number,
    size: number,
    kind = 0,
    kinds = 1,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.75);
      this.spawn(
        x,
        y,
        Math.cos(angle) * v,
        Math.sin(angle) * v,
        life * (0.5 + Math.random() * 0.5),
        size * (0.5 + Math.random() * 0.8),
        kind + (kinds > 1 ? Math.floor(Math.random() * kinds) : 0),
      );
    }
  }

  step(dt: number, gravity = 0, drag = 1.5): void {
    const keep = Math.exp(-drag * dt);
    for (let i = 0; i < this.capacity; i++) {
      if (this.life[i]! <= 0) continue;
      this.life[i]! -= dt;
      this.vx[i]! *= keep;
      this.vy[i] = this.vy[i]! * keep + gravity * dt;
      this.x[i]! += this.vx[i]! * dt;
      this.y[i]! += this.vy[i]! * dt;
    }
  }

  /** Sin mezcla aditiva (papel picado sobre fondos claros). */
  drawPlain(ctx: CanvasRenderingContext2D, sprites: readonly CanvasImageSource[]): void {
    this.draw(ctx, sprites, 1, "source-over");
  }

  /** Mezcla aditiva; deja `globalAlpha` y la mezcla como estaban. */
  draw(
    ctx: CanvasRenderingContext2D,
    sprites: readonly CanvasImageSource[],
    scale = 1,
    blend: GlobalCompositeOperation = "lighter",
  ): void {
    ctx.globalCompositeOperation = blend;
    for (let i = 0; i < this.capacity; i++) {
      const life = this.life[i]!;
      if (life <= 0) continue;
      const t = life / this.span[i]!;
      const sprite = sprites[this.kind[i]! % sprites.length]!;
      stamp(
        ctx,
        sprite,
        this.x[i]! * scale,
        this.y[i]! * scale,
        this.size[i]! * scale * (0.4 + 0.6 * t),
        t,
      );
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}

/** Estela de luz que sigue a una mano: una cinta que se afina hacia la cola. */
export class Ribbon {
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly ts: Float32Array;
  private head = 0;
  private count = 0;

  constructor(private readonly capacity = 20) {
    this.xs = new Float32Array(capacity);
    this.ys = new Float32Array(capacity);
    this.ts = new Float32Array(capacity);
  }

  clear(): void {
    this.count = 0;
  }

  push(x: number, y: number, t: number): void {
    this.head = (this.head + 1) % this.capacity;
    this.xs[this.head] = x;
    this.ys[this.head] = y;
    this.ts[this.head] = t;
    if (this.count < this.capacity) this.count++;
  }

  /**
   * `t` en segundos (el mismo reloj que `push`), `life` cuánto dura la cola, `width` el ancho
   * en la punta. `color` es el relleno; `sprite` (opcional) suma un halo en cada punto.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    t: number,
    life: number,
    width: number,
    color: string,
    sprite: CanvasImageSource | null,
    strength = 1,
  ): void {
    if (this.count < 2) return;
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = color;
    let ax = this.xs[this.head]!;
    let ay = this.ys[this.head]!;
    let aw = width;
    for (let n = 1; n < this.count; n++) {
      const i = (this.head - n + this.capacity) % this.capacity;
      const age = (t - this.ts[i]!) / life;
      if (age >= 1) break;
      const bx = this.xs[i]!;
      const by = this.ys[i]!;
      const bw = width * (1 - age) * (1 - age);
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy);
      if (len > 0.5) {
        const nx = -dy / len;
        const ny = dx / len;
        ctx.globalAlpha = Math.min(1, (1 - age) * strength);
        ctx.beginPath();
        ctx.moveTo(ax + nx * aw, ay + ny * aw);
        ctx.lineTo(bx + nx * bw, by + ny * bw);
        ctx.lineTo(bx - nx * bw, by - ny * bw);
        ctx.lineTo(ax - nx * aw, ay - ny * aw);
        ctx.closePath();
        ctx.fill();
        if (sprite) stamp(ctx, sprite, bx, by, bw * 5 + 2, (1 - age) * 0.5 * strength);
      }
      ax = bx;
      ay = by;
      aw = bw;
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}

/** Carteles que flotan y se apagan ("+30", "¡Perfecto!"). */
export class Popups {
  private readonly text: string[];
  private readonly color: string[];
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly life: Float32Array;
  private readonly size: Float32Array;
  private next = 0;
  private static readonly SPAN = 0.9;

  constructor(private readonly capacity = 12) {
    this.text = new Array<string>(capacity).fill("");
    this.color = new Array<string>(capacity).fill("#fff");
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
  }

  clear(): void {
    this.life.fill(0);
  }

  spawn(text: string, x: number, y: number, size: number, color = "#ffffff"): void {
    const i = this.next;
    this.next = (i + 1) % this.capacity;
    this.text[i] = text;
    this.color[i] = color;
    this.x[i] = x;
    this.y[i] = y;
    this.size[i] = size;
    this.life[i] = Popups.SPAN;
  }

  step(dt: number): void {
    for (let i = 0; i < this.capacity; i++) {
      if (this.life[i]! > 0) this.life[i]! -= dt;
    }
  }

  /**
   * Cada cartel entra con un salto (crece de más y se asienta), sube y se apaga. Lleva un filo
   * oscuro para leerse sobre fondos claros. `still`: sin salto ni desplazamiento.
   */
  draw(ctx: CanvasRenderingContext2D, font: string, still = false): void {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(6,8,16,0.6)";
    for (let i = 0; i < this.capacity; i++) {
      const life = this.life[i]!;
      if (life <= 0) continue;
      const t = 1 - life / Popups.SPAN;
      const pop = still || t >= 0.22 ? 1 : 0.55 + 0.75 * Math.sin((t / 0.22) * Math.PI * 0.7);
      const size = Math.round(this.size[i]! * pop);
      ctx.font = `700 ${size}px ${font}`;
      ctx.globalAlpha = t < 0.08 ? t / 0.08 : Math.min(1, (1 - t) * 2.6);
      const x = this.x[i]!;
      const y = this.y[i]! - (still ? 0 : t * this.size[i]! * 1.1);
      ctx.lineWidth = Math.max(2, size * 0.12);
      ctx.strokeText(this.text[i]!, x, y);
      ctx.fillStyle = this.color[i]!;
      ctx.fillText(this.text[i]!, x, y);
    }
    ctx.globalAlpha = 1;
  }
}

/**
 * La respuesta a un golpe, igual en todos los juegos: destello de luz, temblor de cámara, un
 * instante de pausa ("hit-stop") y ondas que se abren desde el punto del golpe.
 *
 *   const sim = this.impact.step(dt);      // `sim` es 0 mientras dura la pausa del golpe
 *   …simular con `sim`…                     // this.impact.hit(0.6, "255,80,80") al chocar
 *   this.impact.begin(s, calm);             // antes de dibujar
 *   …dibujar…  this.impact.rings(ctx);
 *   this.impact.end(s, calm);               // al final: destello encima de todo
 *
 * Con `calm` (movimiento reducido) no hay temblor ni pausa y el destello queda casi apagado.
 */
export class Impact {
  private flash = 0;
  private rgb = "255,255,255";
  private shake = 0;
  private freeze = 0;
  private clock = 0;
  private readonly ringX = new Float32Array(Impact.RINGS);
  private readonly ringY = new Float32Array(Impact.RINGS);
  private readonly ringR = new Float32Array(Impact.RINGS);
  private readonly ringLife = new Float32Array(Impact.RINGS);
  private readonly ringColor = new Array<string>(Impact.RINGS).fill("#fff");
  private nextRing = 0;
  private static readonly RINGS = 8;
  private static readonly RING_SPAN = 0.42;

  reset(): void {
    this.flash = this.shake = this.freeze = 0;
    this.ringLife.fill(0);
  }

  /** Solo luz: un destello de pantalla de intensidad `amount` (0 a 1). */
  light(amount: number, rgb = "255,255,255"): void {
    if (amount >= this.flash) {
      this.flash = amount;
      this.rgb = rgb;
    }
  }

  /**
   * Un golpe de fuerza `strength` (0 a 1): destello, temblor y, desde 0,5, una pausa corta.
   * Los aciertos comunes van con 0,15–0,3; un choque o un premio grande, con 0,6–1.
   */
  hit(strength: number, rgb = "255,255,255"): void {
    this.light(0.04 + strength * 0.3, rgb);
    if (strength > this.shake) this.shake = strength;
    if (strength >= 0.5) this.freeze = Math.max(this.freeze, 0.02 + strength * 0.05);
  }

  /** Una onda que se abre desde (x, y) hasta `radius`. `color` es un color CSS. */
  ring(x: number, y: number, radius: number, color: string): void {
    const i = this.nextRing;
    this.nextRing = (i + 1) % Impact.RINGS;
    this.ringX[i] = x;
    this.ringY[i] = y;
    this.ringR[i] = radius;
    this.ringLife[i] = Impact.RING_SPAN;
    this.ringColor[i] = color;
  }

  /** Avanza los efectos y devuelve el `dt` para la simulación (0 durante la pausa del golpe). */
  step(dt: number, calm = false): number {
    if (dt <= 0) return 0;
    this.clock += dt;
    this.flash = Math.max(0, this.flash - dt * 1.7);
    this.shake = Math.max(0, this.shake - dt * 3.2);
    for (let i = 0; i < Impact.RINGS; i++) {
      if (this.ringLife[i]! > 0) this.ringLife[i]! -= dt;
    }
    if (calm) {
      this.freeze = 0;
      return dt;
    }
    if (this.freeze > 0) {
      this.freeze -= dt;
      return 0;
    }
    return dt;
  }

  /** Antes de dibujar: corre y agranda apenas la imagen mientras dura el temblor. */
  begin(s: Surface, calm: boolean): void {
    if (calm || this.shake < 0.02) return;
    const power = this.shake * this.shake;
    const reach = Math.min(s.w, s.h) * 0.022 * power;
    const zoom = 1 + (reach * 2.4) / Math.min(s.w, s.h);
    const t = this.clock * 62;
    s.ctx.translate(s.w / 2 + Math.sin(t) * reach, s.h / 2 + Math.cos(t * 1.31) * reach);
    s.ctx.scale(zoom, zoom);
    s.ctx.translate(-s.w / 2, -s.h / 2);
  }

  /** Las ondas, con luz aditiva (llamar donde tengan que quedar en el orden de dibujo). */
  rings(ctx: CanvasRenderingContext2D): void {
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < Impact.RINGS; i++) {
      const life = this.ringLife[i]!;
      if (life <= 0) continue;
      const t = 1 - life / Impact.RING_SPAN;
      const eased = 1 - (1 - t) * (1 - t);
      const radius = this.ringR[i]! * (0.25 + 0.75 * eased);
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = this.ringColor[i]!;
      ctx.lineWidth = Math.max(1.5, this.ringR[i]! * 0.09 * (1 - t));
      ctx.beginPath();
      ctx.arc(this.ringX[i]!, this.ringY[i]!, radius, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /** Al final del cuadro: vuelve la cámara a su lugar y suma el destello encima de todo. */
  end(s: Surface, calm: boolean): void {
    const { ctx } = s;
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    const flash = calm ? Math.min(0.05, this.flash) : this.flash;
    if (flash <= 0.004) return;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = flash;
    ctx.fillStyle = `rgb(${this.rgb})`;
    ctx.fillRect(0, 0, s.w, s.h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}

// ── Texturas 2D por nombre ───────────────────────────────────────────────────────────────

export interface NamedImage {
  image: HTMLCanvasElement | HTMLImageElement;
  /** Sube cuando llega el archivo: quien la haya horneado en un fondo, lo rehace. */
  version: number;
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const named = new Map<string, NamedImage>();
let manifest: Promise<readonly string[]> | null = null;

function loadManifest(): Promise<readonly string[]> {
  manifest ??= fetch(`${BASE}/textures/manifest.json`)
    .then((response) => (response.ok ? (response.json() as Promise<unknown>) : null))
    .then((json) => {
      const list = (json as { available?: unknown } | null)?.available;
      return Array.isArray(list)
        ? list
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.replace(/\.webp$/i, ""))
        : [];
    })
    .catch(() => []);
  return manifest;
}

/**
 * Textura 2D con nombre (ver `docs/TEXTURES.md`): sale enseguida la generada por `paint` y,
 * si el manifiesto lista el nombre, se cambia por `public/textures/<nombre>.webp`.
 */
export function namedImage(
  name: string,
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
): NamedImage {
  const existing = named.get(name);
  if (existing) return existing;
  const canvas = makeCanvas(width, height);
  paint(canvas.getContext("2d")!, width, height);
  const entry: NamedImage = { image: canvas, version: 0 };
  named.set(name, entry);
  void loadManifest().then((available) => {
    if (!available.includes(name)) return;
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      entry.image = image;
      entry.version++;
    };
    image.src = `${BASE}/textures/${name}.webp`;
  });
  return entry;
}

/** Ruido determinista para pintar texturas (no hace falta azar de verdad). */
export function paintRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const TAU = Math.PI * 2;
export const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Fondo quieto horneado una vez por tamaño (a resolución del dispositivo). */
export class Backdrop {
  private canvas: HTMLCanvasElement | null = null;

  build(s: Surface, paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): void {
    const canvas = this.canvas ?? makeCanvas(1, 1);
    canvas.width = Math.round(s.w * s.dpr);
    canvas.height = Math.round(s.h * s.dpr);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    paint(ctx, s.w, s.h);
    this.canvas = canvas;
  }

  draw(s: Surface): void {
    if (this.canvas) s.ctx.drawImage(this.canvas, 0, 0, s.w, s.h);
  }
}

/** Mancha de luz suave (para hornear fondos: crea un degradado, no usar por cuadro). */
export function softBlob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rgb: string,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  gradient.addColorStop(0, `rgba(${rgb},${alpha})`);
  gradient.addColorStop(0.5, `rgba(${rgb},${alpha * 0.35})`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = gradient;
  ctx.globalCompositeOperation = "lighter";
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Oscurece los bordes del fondo para que el centro quede iluminado. */
export function vignette(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 0.55): void {
  const gradient = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.35,
    w / 2,
    h / 2,
    Math.hypot(w, h) * 0.6,
  );
  gradient.addColorStop(0, "rgba(0,0,0,0)");
  gradient.addColorStop(1, `rgba(0,0,0,${alpha})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

/** Polvo de luz: puntitos claros repartidos con una semilla fija. */
export function dust(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  seed = 7,
  maxAlpha = 0.6,
): void {
  const random = paintRandom(seed);
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < count; i++) {
    const x = random() * w;
    const y = random() * h;
    const r = 0.4 + random() * 1.1;
    ctx.globalAlpha = random() * maxAlpha;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Lleva la cuenta de lo que se mandó al HUD para no llamarlo en todos los cuadros. */
export class HudSync {
  private score = -1;
  private lives = -1;
  private time = -1;
  private meter = -1;
  private note: string | undefined = "\u0000";

  reset(): void {
    this.score = this.lives = this.time = this.meter = -1;
    this.note = "\u0000";
  }

  push(
    game: MotionGame,
    score: number,
    extra: {
      lives?: number;
      maxLives?: number;
      time?: number;
      meter?: number;
      meterLabel?: string;
      note?: string;
    },
  ): void {
    const time = extra.time === undefined ? -1 : Math.ceil(extra.time);
    const meter = extra.meter === undefined ? -1 : Math.round(extra.meter * 50);
    const lives = extra.lives ?? -1;
    if (
      score === this.score &&
      lives === this.lives &&
      time === this.time &&
      meter === this.meter &&
      extra.note === this.note
    ) {
      return;
    }
    this.score = score;
    this.lives = lives;
    this.time = time;
    this.meter = meter;
    this.note = extra.note;
    game.setHud({ score, ...extra });
  }
}
