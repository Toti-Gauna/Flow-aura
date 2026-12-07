import { Gateway, type GatewayOptions, type Session } from "../engine/gateway";
import type { Connection } from "../engine/types";
import { ServerMessageSchema, type ClientMessage, type ServerMessage } from "../protocol";
import { secureId } from "../random";
import {
  Emitter,
  isTerminalCloseCode,
  type RealtimeTransport,
  type TransportStatus,
} from "./transport";

export interface MemoryTransport extends RealtimeTransport {
  /** Simula una caída de red: el servidor ve la desconexión y el transporte queda cerrado. */
  simulateDrop(): void;
  /** Simula un corte breve: el servidor ve la desconexión y el transporte reconecta solo. */
  simulateBlip(): void;
}

export interface MemoryHub {
  readonly gateway: Gateway;
  connect(): MemoryTransport;
  dispose(): void;
}

/**
 * Servidor de salas dentro del mismo proceso: corre el mismo `Gateway` que el servicio
 * WebSocket. Cada mensaje viaja serializado a JSON y de forma asíncrona, como por la red.
 * Sirve para tests, Storybook y demos en una sola pestaña.
 */
export function createMemoryHub(options: Partial<GatewayOptions> = {}): MemoryHub {
  const gateway = new Gateway(options);
  const live = new Set<MemoryTransport>();

  function connect(): MemoryTransport {
    const messages = new Emitter<ServerMessage>();
    const statuses = new Emitter<TransportStatus>();
    let status: TransportStatus = "idle";
    let session: Session | null = null;
    let closeCode: number | null = null;

    const setStatus = (next: TransportStatus) => {
      if (next === status) return;
      status = next;
      statuses.emit(next);
    };

    const teardown = (notifyServer: boolean) => {
      const current = session;
      session = null;
      if (current && notifyServer) current.close();
      setStatus("closed");
    };

    const open = () => {
      const connection: Connection = {
        id: secureId(),
        send(message) {
          const wire = JSON.stringify(message);
          queueMicrotask(() => {
            if (session !== current) return;
            const parsed = ServerMessageSchema.safeParse(JSON.parse(wire));
            if (parsed.success) messages.emit(parsed.data);
          });
        },
        close(code) {
          // El servidor cierra la conexión (expulsión, reemplazo, sala cerrada).
          queueMicrotask(() => {
            if (session !== current) return;
            if (code !== undefined && isTerminalCloseCode(code)) closeCode = code;
            teardown(true);
          });
        },
      };
      const current = gateway.open(connection);
      session = current;
      setStatus("open");
    };

    const transport: MemoryTransport = {
      get status() {
        return status;
      },
      get closeCode() {
        return closeCode;
      },
      connect() {
        if (status === "open") return;
        closeCode = null;
        setStatus("connecting");
        open();
      },
      send(message: ClientMessage) {
        const current = session;
        if (!current || status !== "open") return false;
        const wire = JSON.stringify(message);
        queueMicrotask(() => {
          if (session === current) current.receive(wire);
        });
        return true;
      },
      onMessage: (listener) => messages.on(listener),
      onStatus: (listener) => statuses.on(listener),
      close() {
        teardown(true);
        live.delete(transport);
      },
      simulateDrop() {
        teardown(true);
      },
      simulateBlip() {
        const current = session;
        session = null;
        current?.close();
        setStatus("reconnecting");
        queueMicrotask(() => {
          if (status === "reconnecting") open();
        });
      },
    };
    live.add(transport);
    return transport;
  }

  return {
    gateway,
    connect,
    dispose() {
      for (const transport of [...live]) transport.close();
      gateway.shutdown();
    },
  };
}
