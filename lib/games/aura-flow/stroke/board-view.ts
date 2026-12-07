import { auraColor } from "../palette";
import type { BoardEvent, BoardModel, ModelStroke } from "./board-model";
import { FxLayer, type FxLevel } from "./fx";
import { baseWidth } from "./geometry";
import { StrokeRenderer, type Ctx } from "./renderer";

/**
 * Une el modelo del tablero con las tres capas de canvas y el bucle de cuadros. Con
 * `interpolate`, los puntos de cada lote se revelan a lo largo de un par de cuadros, así la
 * línea avanza de forma continua aunque los lotes lleguen cada 33 ms. El bucle solo corre
 * mientras hay algo que pintar.
 */

export interface BoardLayers {
  ink: Ctx;
  live: Ctx | null;
  fx: Ctx | null;
}

export interface BoardViewOptions {
  interpolate: boolean;
  glow: boolean;
  fx: FxLevel;
  requestFrame?: (callback: (now: number) => void) => number;
  cancelFrame?: (handle: number) => void;
  /** Se llama tras cada cuadro con lo que se ve (para tests y diagnóstico). */
  onRender?: (stats: { strokes: number; points: number }) => void;
}

/** Cuadros en los que se revela el atraso de un lote (≈ 33 ms a 60 fps). */
const CATCH_UP_FRAMES = 2;

export class BoardView {
  private readonly renderer: StrokeRenderer;
  private readonly fx: FxLayer | null;
  private readonly visible = new Map<string, number>();
  private readonly finished = new Set<string>();
  private readonly unsubscribe: () => void;
  private frameHandle: number | null = null;
  private width = 0;
  private disposed = false;

  constructor(
    private readonly model: BoardModel,
    layers: BoardLayers,
    private readonly options: BoardViewOptions,
  ) {
    this.renderer = new StrokeRenderer(layers.ink, layers.live, { glow: options.glow });
    this.fx = layers.fx ? new FxLayer(layers.fx, options.fx) : null;
    this.unsubscribe = model.subscribe((event) => this.onEvent(event));
  }

  /** Nuevo tamaño en píxeles del canvas: se repinta todo. */
  resize(width: number, height: number): void {
    this.width = width;
    this.renderer.resize(width, height);
    this.fx?.resize(width, height);
    this.redraw();
  }

  dispose(): void {
    this.disposed = true;
    this.unsubscribe();
    if (this.frameHandle !== null) this.cancel(this.frameHandle);
    this.frameHandle = null;
  }

  // ── Interno ──────────────────────────────────────────────────────────────

  private onEvent(event: BoardEvent): void {
    if (event.type === "reset") this.redraw();
    else this.schedule();
  }

  private redraw(): void {
    this.visible.clear();
    this.finished.clear();
    this.fx?.clear();
    const strokes = this.model.strokes;
    this.renderer.redrawAll(strokes);
    for (const stroke of strokes) {
      this.visible.set(stroke.id, stroke.points.length / 2);
      if (stroke.ended) this.finished.add(stroke.id);
    }
    this.frame(this.now());
  }

  private schedule(): void {
    if (this.frameHandle !== null || this.disposed) return;
    this.frameHandle = this.request((now) => {
      this.frameHandle = null;
      this.frame(now);
    });
  }

  private frame(now: number): void {
    if (this.disposed) return;
    let pending = false;
    const live: { stroke: ModelStroke; visible: number }[] = [];

    for (const stroke of this.model.strokes) {
      const total = stroke.points.length / 2;
      let shown = this.visible.get(stroke.id) ?? 0;
      if (shown < total) {
        shown = this.options.interpolate
          ? shown + Math.max(1, Math.ceil((total - shown) / CATCH_UP_FRAMES))
          : total;
        this.visible.set(stroke.id, shown);
        this.renderer.commit(stroke, shown);
      }
      const caughtUp = shown >= total;
      if (!caughtUp) pending = true;
      if (stroke.ended && caughtUp && !this.finished.has(stroke.id)) {
        this.renderer.finish(stroke);
        this.finished.add(stroke.id);
        this.sparkAt(stroke, now);
      } else if (!stroke.ended || !caughtUp) {
        live.push({ stroke, visible: shown });
      }
    }

    const prediction = this.model.prediction;
    const active = live.at(-1);
    this.renderer.drawLive(
      live,
      prediction && active ? { strokeId: active.stroke.id, ...prediction } : null,
    );
    if (this.fx?.draw(now)) pending = true;
    this.options.onRender?.({ strokes: this.model.strokes.length, points: this.visiblePoints() });
    if (pending) this.schedule();
  }

  private sparkAt(stroke: ModelStroke, now: number): void {
    if (!this.fx || stroke.tool !== "pen") return;
    const point = this.renderer.endPoint(stroke);
    if (!point) return;
    this.fx.spark(
      point.x,
      point.y,
      auraColor(stroke.color).hex,
      baseWidth(stroke.tool, stroke.size, this.width),
      now,
    );
  }

  private visiblePoints(): number {
    let total = 0;
    for (const value of this.visible.values()) total += value;
    return total;
  }

  private now(): number {
    return typeof performance === "undefined" ? Date.now() : performance.now();
  }

  private request(callback: (now: number) => void): number {
    return (this.options.requestFrame ?? requestAnimationFrame)(callback);
  }

  private cancel(handle: number): void {
    (this.options.cancelFrame ?? cancelAnimationFrame)(handle);
  }
}
