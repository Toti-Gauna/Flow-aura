import { MAX_POINTS_PER_STROKE, MAX_STROKES_PER_ROUND } from "./constants";
import type { Stroke, StrokeChunk } from "./protocol";

/**
 * Registro de trazos de la ronda en curso. Es la fuente de los checkpoints (para quien
 * entra o se reconecta) y, más adelante, del timelapse y la galería.
 * Vive fuera de la máquina de estados para no copiar miles de puntos en cada lote.
 */

export type AppendResult = "accepted" | "duplicate" | "rejected";

interface Entry extends Stroke {
  nextSeq: number;
}

export class BoardLog {
  private readonly entries: Entry[] = [];
  private readonly byId = new Map<string, Entry>();
  private revision = 0;

  /** Cambia con cada modificación; sirve para saber si hace falta un checkpoint. */
  get version(): number {
    return this.revision;
  }

  get strokeCount(): number {
    return this.entries.length;
  }

  append(chunk: StrokeChunk): AppendResult {
    const existing = this.byId.get(chunk.strokeId);
    if (!existing) {
      if (chunk.seq !== 0 || this.entries.length >= MAX_STROKES_PER_ROUND) return "rejected";
      const entry: Entry = {
        strokeId: chunk.strokeId,
        tool: chunk.tool,
        color: chunk.color,
        size: chunk.size,
        points: [...chunk.points],
        ended: false,
        nextSeq: 1,
      };
      this.entries.push(entry);
      this.byId.set(entry.strokeId, entry);
      this.revision++;
      return "accepted";
    }
    if (existing.ended) return "rejected";
    if (chunk.seq < existing.nextSeq) return "duplicate";
    if (existing.points.length + chunk.points.length > MAX_POINTS_PER_STROKE * 2) return "rejected";
    // Un salto de secuencia (lote perdido) se acepta: el trazo sigue desde el punto nuevo.
    existing.points.push(...chunk.points);
    existing.nextSeq = chunk.seq + 1;
    this.revision++;
    return "accepted";
  }

  end(strokeId: string): boolean {
    const entry = this.byId.get(strokeId);
    if (!entry || entry.ended) return false;
    entry.ended = true;
    this.revision++;
    return true;
  }

  /** Deshace el último trazo. Devuelve su id o null si no había. */
  undo(): string | null {
    const entry = this.entries.pop();
    if (!entry) return null;
    this.byId.delete(entry.strokeId);
    this.revision++;
    return entry.strokeId;
  }

  clear(): void {
    if (this.entries.length === 0) return;
    this.entries.length = 0;
    this.byId.clear();
    this.revision++;
  }

  snapshot(): Stroke[] {
    return this.entries.map((entry) => ({
      strokeId: entry.strokeId,
      tool: entry.tool,
      color: entry.color,
      size: entry.size,
      points: [...entry.points],
      ended: entry.ended,
    }));
  }
}
