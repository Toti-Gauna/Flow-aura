import { ServerMessageSchema, type ClientMessage, type ServerMessage } from "../protocol";
import {
  Emitter,
  isTerminalCloseCode,
  type RealtimeTransport,
  type TransportStatus,
} from "./transport";

export interface WsTransportOptions {
  url: string;
  /** Implementación de WebSocket (por defecto la global del navegador o de Node 22+). */
  WebSocketImpl?: typeof WebSocket;
  backoff?: { initialMs: number; maxMs: number };
  /** Fuente de azar para el jitter del backoff (inyectable en tests). */
  random?: () => number;
}

/**
 * Transporte WebSocket con reconexión automática (backoff exponencial con jitter).
 * Valida con zod todo lo que llega: un mensaje que no cumple el contrato se descarta.
 * Reanudar la sesión (`resume` con el token) es responsabilidad de la capa de juego.
 */
export function createWsTransport(options: WsTransportOptions): RealtimeTransport {
  const WebSocketImpl = options.WebSocketImpl ?? globalThis.WebSocket;
  const { initialMs, maxMs } = options.backoff ?? { initialMs: 250, maxMs: 5_000 };
  const random = options.random ?? Math.random;
  const messages = new Emitter<ServerMessage>();
  const statuses = new Emitter<TransportStatus>();

  let status: TransportStatus = "idle";
  let socket: WebSocket | null = null;
  let attempt = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let closedByUser = false;
  let closeCode: number | null = null;

  const setStatus = (next: TransportStatus) => {
    if (next === status) return;
    status = next;
    statuses.emit(next);
  };

  const scheduleReconnect = () => {
    const base = Math.min(maxMs, initialMs * 2 ** attempt);
    const delay = Math.round(base / 2 + (random() * base) / 2);
    attempt++;
    setStatus("reconnecting");
    retryTimer = setTimeout(open, delay);
  };

  function open() {
    retryTimer = null;
    if (closedByUser) return;
    if (status !== "reconnecting") setStatus("connecting");
    const ws = new WebSocketImpl(options.url);
    socket = ws;
    ws.onopen = () => {
      attempt = 0;
      setStatus("open");
    };
    ws.onmessage = (event: MessageEvent) => {
      if (typeof event.data !== "string") return;
      let data: unknown;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      const parsed = ServerMessageSchema.safeParse(data);
      if (parsed.success) messages.emit(parsed.data);
    };
    ws.onclose = (event: CloseEvent) => {
      if (socket !== ws) return;
      socket = null;
      if (isTerminalCloseCode(event.code)) {
        closeCode = event.code;
        closedByUser = true;
      }
      if (closedByUser) setStatus("closed");
      else scheduleReconnect();
    };
    ws.onerror = () => {
      // El cierre posterior dispara la reconexión; no hay nada más que hacer acá.
    };
  }

  return {
    get status() {
      return status;
    },
    get closeCode() {
      return closeCode;
    },
    connect() {
      if (status === "connecting" || status === "open" || status === "reconnecting") return;
      closedByUser = false;
      closeCode = null;
      attempt = 0;
      open();
    },
    send(message: ClientMessage) {
      if (!socket || socket.readyState !== WebSocketImpl.OPEN) return false;
      socket.send(JSON.stringify(message));
      return true;
    },
    onMessage: (listener) => messages.on(listener),
    onStatus: (listener) => statuses.on(listener),
    close() {
      closedByUser = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
      retryTimer = null;
      const current = socket;
      socket = null;
      current?.close(1000, "Cerrado por la app");
      setStatus("closed");
    },
  };
}
