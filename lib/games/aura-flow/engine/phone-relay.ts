import { MAX_POINTS_PER_CHUNK } from "../constants";
import type { StrokeChunk } from "../protocol";
import type { EngineDeps, TimerHandle } from "./types";
import { decodePoints, encodePoints } from "../stroke/codec";

/**
 * Relay de trazos hacia los celulares de quienes adivinan. La TV recibe cada lote apenas
 * llega (30 Hz, es la que todos miran); los celulares, que muestran una vista previa, lo
 * reciben de a dos lotes unidos (~15 Hz). Así se ahorra la mitad de los encabezados en 7 de
 * los 8 destinatarios y la sala se mantiene debajo de 40 KB/s. Un lote nunca espera más de
 * `delayMs`: si quien dibuja se detiene, sale solo.
 */

export const PHONE_RELAY_DELAY_MS = 70;

/** Une dos lotes consecutivos del mismo trazo; null si no se pueden unir. */
export function mergeChunks(first: StrokeChunk, second: StrokeChunk): StrokeChunk | null {
  if (
    first.strokeId !== second.strokeId ||
    second.seq !== first.seq + 1 ||
    first.tool !== second.tool ||
    first.color !== second.color ||
    first.size !== second.size ||
    (first.points.length + second.points.length) / 2 > MAX_POINTS_PER_CHUNK
  ) {
    return null;
  }
  const a = decodePoints(first.points);
  const b = decodePoints(second.points);
  if (!a || !b) return null;
  return { ...second, points: encodePoints([...a, ...b]) };
}

export class PhoneRelay {
  private pending: StrokeChunk | null = null;
  private timer: TimerHandle | null = null;

  constructor(
    private readonly send: (chunk: StrokeChunk) => void,
    private readonly deps: Pick<EngineDeps, "setTimer" | "clearTimer">,
    private readonly delayMs = PHONE_RELAY_DELAY_MS,
  ) {}

  push(chunk: StrokeChunk): void {
    if (this.pending) {
      const merged = mergeChunks(this.pending, chunk);
      if (merged) {
        this.pending = null;
        this.cancel();
        this.send(merged);
        return;
      }
      this.flush();
    }
    this.pending = chunk;
    this.timer = this.deps.setTimer(() => {
      this.timer = null;
      this.flush();
    }, this.delayMs);
  }

  /** Manda lo pendiente ya (antes de cualquier otro mensaje, para no alterar el orden). */
  flush(): void {
    this.cancel();
    const pending = this.pending;
    this.pending = null;
    if (pending) this.send(pending);
  }

  dispose(): void {
    this.cancel();
    this.pending = null;
  }

  private cancel(): void {
    if (this.timer !== null) this.deps.clearTimer(this.timer);
    this.timer = null;
  }
}
