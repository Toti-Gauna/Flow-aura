import { auraColor } from "../palette";
import type { ModelStroke } from "./board-model";
import { baseWidth, distance, nextWidth, toPixel } from "./geometry";

/**
 * Pinta trazos en canvas de forma incremental: cada segmento se dibuja una sola vez sobre la
 * capa de tinta, así el costo por cuadro no crece con el tamaño del dibujo. El suavizado usa
 * curvas cuadráticas entre puntos medios (el punto registrado es el control de la curva).
 *
 * Capas:
 * - **ink**: todo lo ya trazado. Solo se redibuja entera con `undo`, `clear`, un checkpoint
 *   o un cambio de tamaño. El borrador vive acá (composición `destination-out`).
 * - **live**: la punta provisoria de los trazos en curso y su cabezal luminoso; se borra y
 *   se vuelve a pintar en cada cuadro.
 */

export type Ctx = Pick<
  CanvasRenderingContext2D,
  | "save"
  | "restore"
  | "beginPath"
  | "moveTo"
  | "lineTo"
  | "quadraticCurveTo"
  | "arc"
  | "stroke"
  | "fill"
  | "clearRect"
  | "createRadialGradient"
> & {
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  strokeStyle: CanvasRenderingContext2D["strokeStyle"];
  fillStyle: CanvasRenderingContext2D["fillStyle"];
  shadowBlur: number;
  shadowColor: string;
  globalAlpha: number;
  globalCompositeOperation: GlobalCompositeOperation;
};

export interface RendererOptions {
  /** Halo de aura alrededor de la tinta (se apaga en el tier `lite`). */
  glow: boolean;
}

/** Puntos que deja la estela del cabezal mientras el trazo está en curso. */
const TRAIL_POINTS = 8;

interface StrokeState {
  /** Último segmento curvo ya pintado (los segmentos van de 1 a n − 2). */
  segments: number;
  width: number | null;
  finished: boolean;
}

export class StrokeRenderer {
  private width = 0;
  private height = 0;
  private readonly states = new Map<string, StrokeState>();

  constructor(
    private readonly ink: Ctx,
    private readonly live: Ctx | null,
    private readonly options: RendererOptions,
  ) {}

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  /** Borra todo y pinta los trazos desde cero (después de undo, clear o checkpoint). */
  redrawAll(strokes: readonly ModelStroke[]): void {
    this.states.clear();
    this.ink.clearRect(0, 0, this.width, this.height);
    for (const stroke of strokes) {
      this.commit(stroke, stroke.points.length / 2);
      if (stroke.ended) this.finish(stroke);
    }
  }

  /** Pinta los segmentos nuevos del trazo hasta el punto `visible` (cantidad de puntos). */
  commit(stroke: ModelStroke, visible: number): void {
    const state = this.stateOf(stroke.id);
    if (state.finished) return;
    const lastSegment = Math.min(visible, stroke.points.length / 2) - 2;
    if (lastSegment <= state.segments) return;
    const base = this.base(stroke);
    const p = stroke.points;
    this.begin(this.ink, stroke);
    for (let i = state.segments + 1; i <= lastSegment; i++) {
      const [sx, sy] = i === 1 ? [p[0]!, p[1]!] : midpoint(p, i - 1, i);
      const [ex, ey] = midpoint(p, i, i + 1);
      state.width =
        stroke.tool === "eraser"
          ? base
          : nextWidth(
              state.width,
              distance(p[i * 2]!, p[i * 2 + 1]!, p[i * 2 + 2]!, p[i * 2 + 3]!),
              base,
            );
      this.ink.lineWidth = state.width;
      if (this.options.glow && stroke.tool === "pen") this.ink.shadowBlur = state.width * 0.9;
      this.ink.beginPath();
      this.ink.moveTo(this.x(sx), this.y(sy));
      this.ink.quadraticCurveTo(this.x(p[i * 2]!), this.y(p[i * 2 + 1]!), this.x(ex), this.y(ey));
      this.ink.stroke();
    }
    this.ink.restore();
    state.segments = lastSegment;
  }

  /** Cierra el trazo en la capa de tinta: dibuja la punta final (o el punto de un toque). */
  finish(stroke: ModelStroke): void {
    const state = this.stateOf(stroke.id);
    if (state.finished) return;
    this.commit(stroke, stroke.points.length / 2);
    this.drawTail(this.ink, stroke, stroke.points.length / 2, null, state);
    state.finished = true;
  }

  /**
   * Capa viva: para cada trazo en curso, la punta desde el último segmento pintado hasta el
   * último punto visible (o el punto predicho) y un cabezal luminoso.
   */
  drawLive(
    strokes: readonly { stroke: ModelStroke; visible: number }[],
    prediction: { strokeId: string; x: number; y: number } | null,
  ): void {
    const live = this.live;
    if (!live) return;
    live.clearRect(0, 0, this.width, this.height);
    for (const { stroke, visible } of strokes) {
      const state = this.stateOf(stroke.id);
      if (state.finished || visible === 0) continue;
      const predicted = prediction?.strokeId === stroke.id ? prediction : null;
      this.drawTail(live, stroke, visible, predicted, state);
      if (stroke.tool === "pen") {
        this.drawTrail(live, stroke, visible, state);
        this.drawHead(live, stroke, visible, predicted, state);
      }
    }
  }

  /** Último punto pintado de un trazo, en píxeles (para los efectos). */
  endPoint(stroke: ModelStroke): { x: number; y: number } | null {
    const n = stroke.points.length;
    if (n < 2) return null;
    return { x: this.x(stroke.points[n - 2]!), y: this.y(stroke.points[n - 1]!) };
  }

  forget(strokeId: string): void {
    this.states.delete(strokeId);
  }

  // ── Interno ──────────────────────────────────────────────────────────────

  private drawTail(
    ctx: Ctx,
    stroke: ModelStroke,
    visible: number,
    predicted: { x: number; y: number } | null,
    state: StrokeState,
  ): void {
    const p = stroke.points;
    const n = Math.min(visible, p.length / 2);
    if (n === 0) return;
    const width = state.width ?? this.base(stroke);
    this.begin(ctx, stroke);
    ctx.lineWidth = width;
    if (this.options.glow && stroke.tool === "pen") ctx.shadowBlur = width * 0.9;
    if (n === 1 && !predicted) {
      // Un toque: un punto redondo.
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(this.x(p[0]!), this.y(p[1]!), width / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const [sx, sy] = n <= 2 ? [p[0]!, p[1]!] : midpoint(p, n - 2, n - 1);
      ctx.beginPath();
      ctx.moveTo(this.x(sx), this.y(sy));
      ctx.lineTo(this.x(p[n * 2 - 2]!), this.y(p[n * 2 - 1]!));
      if (predicted) ctx.lineTo(this.x(predicted.x), this.y(predicted.y));
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Estela breve detrás del cabezal: los últimos puntos con un brillo que se apaga. */
  private drawTrail(ctx: Ctx, stroke: ModelStroke, visible: number, state: StrokeState): void {
    const p = stroke.points;
    const n = Math.min(visible, p.length / 2);
    const count = Math.min(TRAIL_POINTS, n - 1);
    if (count <= 0) return;
    const width = state.width ?? this.base(stroke);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = auraColor(stroke.color).hex;
    for (let i = 1; i <= count; i++) {
      const k = n - 1 - i;
      const strength = 1 - i / (count + 1);
      ctx.globalAlpha = 0.3 * strength;
      ctx.beginPath();
      ctx.arc(
        this.x(p[k * 2]!),
        this.y(p[k * 2 + 1]!),
        width * (0.4 + 0.5 * strength),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }

  private drawHead(
    ctx: Ctx,
    stroke: ModelStroke,
    visible: number,
    predicted: { x: number; y: number } | null,
    state: StrokeState,
  ): void {
    const p = stroke.points;
    const n = Math.min(visible, p.length / 2);
    const x = this.x(predicted?.x ?? p[n * 2 - 2]!);
    const y = this.y(predicted?.y ?? p[n * 2 - 1]!);
    const radius = (state.width ?? this.base(stroke)) * 1.6;
    const color = auraColor(stroke.color).hex;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, "rgba(255,255,255,0.95)");
    gradient.addColorStop(0.35, color);
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private begin(ctx: Ctx, stroke: ModelStroke): void {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (stroke.tool === "eraser") {
      ctx.globalCompositeOperation = ctx === this.ink ? "destination-out" : "source-over";
      // En la capa viva el borrador se ve como un trazo tenue (no hay nada que borrar ahí).
      ctx.strokeStyle = ctx === this.ink ? "#000" : "rgba(245,245,250,0.18)";
      ctx.shadowBlur = 0;
    } else {
      const color = auraColor(stroke.color).hex;
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 0;
    }
  }

  private base(stroke: ModelStroke): number {
    return baseWidth(stroke.tool, stroke.size, this.width);
  }

  private stateOf(id: string): StrokeState {
    let state = this.states.get(id);
    if (!state) {
      state = { segments: 0, width: null, finished: false };
      this.states.set(id, state);
    }
    return state;
  }

  private x(value: number): number {
    return toPixel(value, this.width);
  }

  private y(value: number): number {
    return toPixel(value, this.height);
  }
}

function midpoint(p: readonly number[], a: number, b: number): [number, number] {
  return [(p[a * 2]! + p[b * 2]!) / 2, (p[a * 2 + 1]! + p[b * 2 + 1]!) / 2];
}
