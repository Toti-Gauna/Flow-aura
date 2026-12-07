import type { CheckpointReason, Stroke, StrokeChunk } from "../protocol";
import { decodePoints } from "./codec";
import type { BrushSize, StrokeTool } from "./geometry";

/**
 * Estado del tablero en un cliente (TV, celular que adivina o que dibuja). Recibe los lotes
 * del servidor o los puntos locales de quien dibuja y avisa a los renderers qué cambió.
 */

export interface ModelStroke {
  id: string;
  tool: StrokeTool;
  color: number;
  size: BrushSize;
  /** Puntos absolutos [x0, y0, x1, y1, …] en el lienzo lógico. */
  points: number[];
  ended: boolean;
}

export type BoardEvent =
  | { type: "reset" }
  | { type: "points"; stroke: ModelStroke }
  | { type: "ended"; stroke: ModelStroke }
  | { type: "prediction" };

export interface StrokeMeta {
  tool: StrokeTool;
  color: number;
  size: BrushSize;
}

export class BoardModel {
  private list: ModelStroke[] = [];
  private readonly byId = new Map<string, ModelStroke>();
  private readonly nextSeq = new Map<string, number>();
  private readonly listeners = new Set<(event: BoardEvent) => void>();
  /** Quien dibuja: aplica sus propios cambios al instante y no espera al servidor. */
  private owner = false;
  /** Hay trazos locales que el servidor quizá todavía no tiene. */
  private dirty = false;
  private predicted: { x: number; y: number } | null = null;

  get strokes(): readonly ModelStroke[] {
    return this.list;
  }

  get pointCount(): number {
    let total = 0;
    for (const stroke of this.list) total += stroke.points.length / 2;
    return total;
  }

  /** Punto predicho por el navegador para el trazo local en curso (solo se dibuja, no viaja). */
  get prediction(): { x: number; y: number } | null {
    return this.predicted;
  }

  subscribe(listener: (event: BoardEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setOwner(owner: boolean): void {
    this.owner = owner;
  }

  // ── Desde el servidor ────────────────────────────────────────────────────

  /** Lote retransmitido por el servidor (puntos con deltas). */
  applyChunk(chunk: StrokeChunk): void {
    const expected = this.nextSeq.get(chunk.strokeId);
    if (expected !== undefined && chunk.seq < expected) return;
    const points = decodePoints(chunk.points);
    if (!points) return;
    this.nextSeq.set(chunk.strokeId, chunk.seq + 1);
    this.appendPoints(chunk.strokeId, chunk, points);
  }

  applyEnd(strokeId: string): void {
    const stroke = this.byId.get(strokeId);
    if (!stroke || stroke.ended) return;
    stroke.ended = true;
    this.emit({ type: "ended", stroke });
  }

  /**
   * Estado completo del servidor. Quien dibuja ignora los `undo` y `clear` (ya los aplicó)
   * y los `sync` mientras tenga trazos propios en vuelo; los `reset` siempre se aplican.
   */
  applyCheckpoint(reason: CheckpointReason, strokes: readonly Stroke[]): void {
    if (this.owner && reason !== "reset" && (reason !== "sync" || this.dirty)) return;
    this.clearState();
    for (const stroke of strokes) {
      const points = decodePoints(stroke.points);
      if (!points) continue;
      const entry: ModelStroke = {
        id: stroke.strokeId,
        tool: stroke.tool,
        color: stroke.color,
        size: stroke.size,
        points,
        ended: stroke.ended,
      };
      this.list.push(entry);
      this.byId.set(entry.id, entry);
      // Los lotes que sigan llegando de este trazo se suman a lo que ya hay.
      this.nextSeq.set(entry.id, 0);
    }
    this.emit({ type: "reset" });
  }

  // ── Desde quien dibuja (local) ───────────────────────────────────────────

  addLocalPoints(strokeId: string, meta: StrokeMeta, points: readonly number[]): void {
    this.dirty = true;
    this.appendPoints(strokeId, meta, points);
  }

  endLocal(strokeId: string): void {
    this.predicted = null;
    this.applyEnd(strokeId);
  }

  setPrediction(point: { x: number; y: number } | null): void {
    if (point === this.predicted) return;
    this.predicted = point;
    this.emit({ type: "prediction" });
  }

  undoLocal(): boolean {
    const stroke = this.list.pop();
    if (!stroke) return false;
    this.byId.delete(stroke.id);
    this.nextSeq.delete(stroke.id);
    // Un `sync` que salió antes del undo traería el trazo de vuelta: se ignora hasta el reset.
    this.dirty = true;
    this.emit({ type: "reset" });
    return true;
  }

  clearLocal(): void {
    this.clearState();
    this.dirty = true;
    this.emit({ type: "reset" });
  }

  /** Vacía el tablero (fin de la sesión o cambio de sala). */
  reset(): void {
    this.clearState();
    this.emit({ type: "reset" });
  }

  // ── Interno ──────────────────────────────────────────────────────────────

  private appendPoints(strokeId: string, meta: StrokeMeta, points: readonly number[]): void {
    let stroke = this.byId.get(strokeId);
    if (!stroke) {
      stroke = {
        id: strokeId,
        tool: meta.tool,
        color: meta.color,
        size: meta.size,
        points: [],
        ended: false,
      };
      this.list.push(stroke);
      this.byId.set(strokeId, stroke);
    }
    if (stroke.ended) return;
    for (const value of points) stroke.points.push(value);
    this.emit({ type: "points", stroke });
  }

  private clearState(): void {
    this.list = [];
    this.byId.clear();
    this.nextSeq.clear();
    this.dirty = false;
    this.predicted = null;
  }

  private emit(event: BoardEvent): void {
    for (const listener of [...this.listeners]) listener(event);
  }
}
