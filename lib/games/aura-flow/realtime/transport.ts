import type { ClientMessage, ServerMessage } from "../protocol";

export type TransportStatus = "idle" | "connecting" | "open" | "reconnecting" | "closed";

/**
 * Canal bidireccional con el servidor de salas. La UI depende solo de esta interfaz;
 * hay un adaptador WebSocket (producción y desarrollo) y uno en memoria (tests, Storybook).
 */
export interface RealtimeTransport {
  readonly status: TransportStatus;
  connect(): void;
  /** Devuelve false si no hay conexión abierta (el mensaje se descarta). */
  send(message: ClientMessage): boolean;
  onMessage(listener: (message: ServerMessage) => void): () => void;
  onStatus(listener: (status: TransportStatus) => void): () => void;
  /** Cierre definitivo pedido por la app (no reconecta). */
  close(): void;
}

/** Emisor mínimo y tipado para los listeners de los transportes. */
export class Emitter<T> {
  private readonly listeners = new Set<(value: T) => void>();

  on(listener: (value: T) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(value: T): void {
    for (const listener of [...this.listeners]) listener(value);
  }
}
