import { MAX_POINTS_PER_CHUNK, MAX_POINTS_PER_STROKE } from "../constants";
import type { ClientMessage, StrokeChunk } from "../protocol";
import { encodePoints } from "./codec";
import { distance, MIN_POINT_DISTANCE, type BrushSize, type StrokeTool } from "./geometry";

/**
 * Graba el trazo de quien dibuja y lo manda en lotes. Los puntos se devuelven al instante
 * para pintarlos en el celular (nunca espera a la red); hacia el servidor salen agrupados a
 * lo sumo cada `flush()` (la UI lo llama cada 33 ms, 30 Hz). Si la conexión está caída,
 * los mensajes quedan en cola y salen en orden cuando vuelve.
 */

type OutgoingMessage = Extract<
  ClientMessage,
  { type: "stroke.chunk" | "stroke.end" | "stroke.undo" | "board.clear" }
>;

export interface RecorderOptions {
  /** Devuelve false si no se pudo enviar (sin conexión). */
  send: (message: OutgoingMessage) => boolean;
  newStrokeId: () => string;
  minDistance?: number;
}

interface ActiveStroke {
  id: string;
  tool: StrokeTool;
  color: number;
  size: BrushSize;
  seq: number;
  /** Puntos aún no enviados. */
  pending: number[];
  total: number;
  lastX: number;
  lastY: number;
}

export class StrokeRecorder {
  private active: ActiveStroke | null = null;
  private readonly queue: OutgoingMessage[] = [];
  private readonly minDistance: number;

  constructor(private readonly options: RecorderOptions) {
    this.minDistance = options.minDistance ?? MIN_POINT_DISTANCE;
  }

  get drawing(): boolean {
    return this.active !== null;
  }

  get activeStrokeId(): string | null {
    return this.active?.id ?? null;
  }

  /** Hay mensajes esperando conexión o puntos sin enviar. */
  get hasPending(): boolean {
    return this.queue.length > 0 || (this.active?.pending.length ?? 0) > 0;
  }

  /** Empieza un trazo con su primer punto. Devuelve el id y los puntos a pintar. */
  begin(tool: StrokeTool, color: number, size: BrushSize, x: number, y: number) {
    if (this.active) this.end();
    const id = this.options.newStrokeId();
    this.active = { id, tool, color, size, seq: 0, pending: [x, y], total: 1, lastX: x, lastY: y };
    return { strokeId: id, points: [x, y] };
  }

  /**
   * Agrega puntos (los eventos coalescidos de un `pointermove`). Descarta los que están
   * demasiado cerca del anterior y corta el trazo al llegar al límite de puntos.
   * Devuelve los puntos aceptados, para pintarlos ya.
   */
  move(points: readonly number[]): number[] {
    const stroke = this.active;
    if (!stroke) return [];
    const accepted: number[] = [];
    for (let i = 0; i + 1 < points.length; i += 2) {
      if (stroke.total >= MAX_POINTS_PER_STROKE) break;
      const x = points[i]!;
      const y = points[i + 1]!;
      if (distance(stroke.lastX, stroke.lastY, x, y) < this.minDistance) continue;
      stroke.pending.push(x, y);
      accepted.push(x, y);
      stroke.total++;
      stroke.lastX = x;
      stroke.lastY = y;
    }
    return accepted;
  }

  /** Termina el trazo: envía lo que quedaba y el `stroke.end`. Devuelve el id cerrado. */
  end(): string | null {
    const stroke = this.active;
    if (!stroke) return null;
    this.packPending(stroke);
    this.queue.push({ type: "stroke.end", strokeId: stroke.id });
    this.active = null;
    this.flushQueue();
    return stroke.id;
  }

  /** Deshacer y limpiar viajan por la misma cola para respetar el orden con los trazos. */
  undo(): void {
    if (this.active) return;
    this.queue.push({ type: "stroke.undo" });
    this.flushQueue();
  }

  clear(): void {
    if (this.active) this.end();
    this.queue.push({ type: "board.clear" });
    this.flushQueue();
  }

  /** Envía los puntos acumulados como lotes (≤ 256 puntos) y reintenta la cola. */
  flush(): void {
    if (this.active) this.packPending(this.active);
    this.flushQueue();
  }

  private packPending(stroke: ActiveStroke): void {
    while (stroke.pending.length > 0) {
      const slice = stroke.pending.splice(0, MAX_POINTS_PER_CHUNK * 2);
      const chunk: StrokeChunk = {
        strokeId: stroke.id,
        seq: stroke.seq++,
        tool: stroke.tool,
        color: stroke.color,
        size: stroke.size,
        points: encodePoints(slice),
      };
      this.queue.push({ type: "stroke.chunk", chunk });
    }
  }

  private flushQueue(): void {
    while (this.queue.length > 0) {
      if (!this.options.send(this.queue[0]!)) return;
      this.queue.shift();
    }
  }
}
