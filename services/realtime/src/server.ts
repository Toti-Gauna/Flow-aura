import { createServer, type Server } from "node:http";
import type { IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

import { WebSocketServer, type WebSocket } from "ws";

import { isOriginAllowed, type OriginPolicy } from "./origin";
import { MAX_MESSAGE_BYTES } from "../../../lib/games/aura-flow/constants";
import { Gateway, type GatewayOptions } from "../../../lib/games/aura-flow/engine/gateway";
import type { Connection } from "../../../lib/games/aura-flow/engine/types";
import { secureId } from "../../../lib/games/aura-flow/random";
import { PartyRelay } from "../../../lib/party/relay";

export interface RealtimeServerOptions extends OriginPolicy {
  host?: string;
  port: number;
  heartbeatMs?: number;
  sweepMs?: number;
  /** Detrás de un proxy (Fly.io): la IP del cliente sale de `Fly-Client-IP` / `X-Forwarded-For`. */
  trustProxy?: boolean;
  gateway?: Partial<GatewayOptions>;
}

/** IP del cliente, para frenar la fuerza bruta de códigos por origen. */
export function clientAddress(req: IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    const fly = req.headers["fly-client-ip"];
    if (typeof fly === "string" && fly) return fly.trim();
    const forwarded = req.headers["x-forwarded-for"];
    const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.socket.remoteAddress ?? "desconocido";
}

export interface RealtimeServer {
  readonly gateway: Gateway;
  /** Watch Party (`/party`). */
  readonly party: PartyRelay;
  readonly http: Server;
  start(): Promise<number>;
  stop(): Promise<void>;
}

/** Ruta de los sockets de Watch Party; el resto es Aura Flow. */
export const PARTY_PATH = "/party";

/**
 * Servicio WebSocket: Aura Flow (un adaptador delgado sobre `Gateway`) y, en `/party`, el relay
 * de Watch Party.
 */
export function createRealtimeServer(options: RealtimeServerOptions): RealtimeServer {
  const gateway = new Gateway(options.gateway);
  const party = new PartyRelay();
  const alive = new WeakMap<WebSocket, boolean>();

  const http = createServer((req, res) => {
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, rooms: gateway.roomCount, parties: party.roomCount }));
      return;
    }
    res.writeHead(404).end();
  });

  const verifyClient = ({ origin }: { origin?: string }) =>
    isOriginAllowed(origin || undefined, options);
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES, verifyClient });
  const partyWss = new WebSocketServer({ noServer: true, maxPayload: 4096, verifyClient });
  http.on("upgrade", (req, socket, head) => {
    const path = (req.url ?? "/").split("?")[0];
    const target = path === PARTY_PATH ? partyWss : wss;
    target.handleUpgrade(req, socket, head, (ws) => target.emit("connection", ws, req));
  });

  partyWss.on("connection", (ws) => {
    alive.set(ws, true);
    const session = party.open({
      id: secureId(),
      send(message) {
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
      },
      close(code, reason) {
        ws.close(code, reason);
      },
    });
    ws.on("pong", () => alive.set(ws, true));
    ws.on("message", (data, isBinary) => {
      if (!isBinary) session.receive(data.toString());
    });
    ws.on("close", () => session.close());
    ws.on("error", () => ws.terminate());
  });

  wss.on("connection", (ws, req) => {
    alive.set(ws, true);
    const connection: Connection = {
      id: secureId(),
      remote: clientAddress(req, options.trustProxy ?? false),
      send(message) {
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
      },
      close(code, reason) {
        ws.close(code, reason);
      },
    };
    const session = gateway.open(connection);
    ws.on("pong", () => alive.set(ws, true));
    ws.on("message", (data, isBinary) => {
      if (isBinary) return;
      session.receive(data.toString());
    });
    ws.on("close", () => session.close());
    ws.on("error", () => ws.terminate());
  });

  // Heartbeat: un celular que se durmió sin cerrar el socket se detecta en ~2 intervalos.
  const heartbeat = setInterval(() => {
    for (const ws of [...wss.clients, ...partyWss.clients]) {
      if (alive.get(ws) === false) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, options.heartbeatMs ?? 15_000);
  const sweeper = setInterval(() => {
    gateway.sweep();
    party.sweep();
  }, options.sweepMs ?? 60_000);
  heartbeat.unref();
  sweeper.unref();

  return {
    gateway,
    party,
    http,
    start: () =>
      new Promise((resolve, reject) => {
        http.once("error", reject);
        http.listen(options.port, options.host ?? "0.0.0.0", () => {
          resolve((http.address() as AddressInfo).port);
        });
      }),
    stop: () =>
      new Promise((resolve) => {
        clearInterval(heartbeat);
        clearInterval(sweeper);
        gateway.shutdown();
        party.shutdown();
        for (const ws of [...wss.clients, ...partyWss.clients]) ws.terminate();
        partyWss.close();
        wss.close(() => http.close(() => resolve()));
      }),
  };
}
