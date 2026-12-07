import type { Gateway, Session } from "../engine/gateway";
import type { Connection } from "../engine/types";
import { ServerMessageSchema, type ClientMessage, type ServerMessage } from "../protocol";
import { secureId } from "../random";
import {
  Emitter,
  isTerminalCloseCode,
  type RealtimeTransport,
  type TransportStatus,
} from "./transport";

/**
 * Sala sin servidor para la demo estática: la pestaña de la TV corre el `Gateway` y las
 * pestañas de los "celulares" (del mismo navegador) le hablan por `BroadcastChannel`, uno por
 * código de sala. Los mensajes viajan como JSON, igual que por WebSocket.
 */

/** Del celular a la TV. */
type UpPacket =
  | { dir: "up"; kind: "open"; from: string }
  | { dir: "up"; kind: "msg"; from: string; data: string }
  | { dir: "up"; kind: "close"; from: string };

/** De la TV a un celular (`to`) o a todos. */
type DownPacket =
  | { dir: "down"; kind: "opened"; to: string }
  | { dir: "down"; kind: "msg"; to: string; data: string }
  | { dir: "down"; kind: "close"; to: string; code: number }
  | { dir: "down"; kind: "host-gone" };

type Packet = UpPacket | DownPacket;

export const channelName = (code: string) => `aura-flow-demo:${code}`;

/** Cada cuánto se reintenta encontrar a la TV mientras no responde. */
const RETRY_MS = 1000;

export interface BroadcastHost {
  dispose(): void;
}

/** Expone una sala del `Gateway` de esta pestaña a las otras pestañas del navegador. */
export function createBroadcastHost(gateway: Gateway, code: string): BroadcastHost {
  const channel = new BroadcastChannel(channelName(code));
  const sessions = new Map<string, Session>();
  const post = (packet: Packet) => channel.postMessage(packet);

  channel.onmessage = (event: MessageEvent<Packet>) => {
    const packet = event.data;
    if (packet.dir !== "up") return;
    const id = packet.from;
    switch (packet.kind) {
      case "open": {
        sessions.get(id)?.close();
        const connection: Connection = {
          id,
          send: (message: ServerMessage) =>
            post({ dir: "down", kind: "msg", to: id, data: JSON.stringify(message) }),
          close: (closeCode) => {
            sessions.delete(id);
            post({ dir: "down", kind: "close", to: id, code: closeCode ?? 1000 });
          },
        };
        sessions.set(id, gateway.open(connection));
        post({ dir: "down", kind: "opened", to: id });
        return;
      }
      case "msg":
        sessions.get(id)?.receive(packet.data);
        return;
      case "close":
        sessions.get(id)?.close();
        sessions.delete(id);
        return;
    }
  };

  const goodbye = () => post({ dir: "down", kind: "host-gone" });
  window.addEventListener("pagehide", goodbye);

  return {
    dispose() {
      window.removeEventListener("pagehide", goodbye);
      goodbye();
      for (const session of sessions.values()) session.close();
      sessions.clear();
      channel.close();
    },
  };
}

/** Transporte del "celular" de la demo: busca a la TV de la sala por `BroadcastChannel`. */
export function createBroadcastTransport(code: string): RealtimeTransport {
  const id = secureId();
  const messages = new Emitter<ServerMessage>();
  const statuses = new Emitter<TransportStatus>();
  let channel: BroadcastChannel | null = null;
  let status: TransportStatus = "idle";
  let closeCode: number | null = null;
  let retry: ReturnType<typeof setInterval> | null = null;

  const setStatus = (next: TransportStatus) => {
    if (next === status) return;
    status = next;
    statuses.emit(next);
  };
  const post = (packet: Packet) => channel?.postMessage(packet);
  const knock = () => post({ dir: "up", kind: "open", from: id });
  const stopRetry = () => {
    if (retry !== null) clearInterval(retry);
    retry = null;
  };
  const search = (next: TransportStatus) => {
    setStatus(next);
    knock();
    stopRetry();
    retry = setInterval(knock, RETRY_MS);
  };
  const leave = () => post({ dir: "up", kind: "close", from: id });

  const onPacket = (event: MessageEvent<Packet>) => {
    const packet = event.data;
    if (packet.dir !== "down") return;
    if (packet.kind === "host-gone") {
      if (status === "open") search("reconnecting");
      return;
    }
    if (packet.to !== id) return;
    switch (packet.kind) {
      case "opened":
        stopRetry();
        setStatus("open");
        return;
      case "msg": {
        const parsed = ServerMessageSchema.safeParse(JSON.parse(packet.data));
        if (parsed.success) messages.emit(parsed.data);
        return;
      }
      case "close":
        if (isTerminalCloseCode(packet.code)) {
          closeCode = packet.code;
          shutdown();
        } else {
          search("reconnecting");
        }
        return;
    }
  };

  function shutdown() {
    stopRetry();
    window.removeEventListener("pagehide", leave);
    channel?.close();
    channel = null;
    setStatus("closed");
  }

  return {
    get status() {
      return status;
    },
    get closeCode() {
      return closeCode;
    },
    connect() {
      if (channel) return;
      closeCode = null;
      channel = new BroadcastChannel(channelName(code));
      channel.onmessage = onPacket;
      window.addEventListener("pagehide", leave);
      search("connecting");
    },
    send(message: ClientMessage) {
      if (status !== "open") return false;
      post({ dir: "up", kind: "msg", from: id, data: JSON.stringify(message) });
      return true;
    },
    onMessage: (listener) => messages.on(listener),
    onStatus: (listener) => statuses.on(listener),
    close() {
      leave();
      shutdown();
    },
  };
}
