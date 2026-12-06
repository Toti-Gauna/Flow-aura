import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { WebSocketServer, type WebSocket } from "ws";

import { isOriginAllowed, type OriginPolicy } from "./origin";
import { MAX_MESSAGE_BYTES } from "../../../lib/games/aura-flow/constants";
import { Gateway, type GatewayOptions } from "../../../lib/games/aura-flow/engine/gateway";
import type { Connection } from "../../../lib/games/aura-flow/engine/types";
import { secureId } from "../../../lib/games/aura-flow/random";

export interface RealtimeServerOptions extends OriginPolicy {
  host?: string;
  port: number;
  heartbeatMs?: number;
  sweepMs?: number;
  gateway?: Partial<GatewayOptions>;
}

export interface RealtimeServer {
  readonly gateway: Gateway;
  readonly http: Server;
  start(): Promise<number>;
  stop(): Promise<void>;
}

/** Servicio WebSocket de Aura Flow: un adaptador delgado sobre `Gateway`. */
export function createRealtimeServer(options: RealtimeServerOptions): RealtimeServer {
  const gateway = new Gateway(options.gateway);
  const alive = new WeakMap<WebSocket, boolean>();

  const http = createServer((req, res) => {
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, rooms: gateway.roomCount }));
      return;
    }
    res.writeHead(404).end();
  });

  const wss = new WebSocketServer({
    server: http,
    maxPayload: MAX_MESSAGE_BYTES,
    verifyClient: ({ origin }: { origin?: string }) =>
      isOriginAllowed(origin || undefined, options),
  });

  wss.on("connection", (ws) => {
    alive.set(ws, true);
    const connection: Connection = {
      id: secureId(),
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
    for (const ws of wss.clients) {
      if (alive.get(ws) === false) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, options.heartbeatMs ?? 15_000);
  const sweeper = setInterval(() => gateway.sweep(), options.sweepMs ?? 60_000);
  heartbeat.unref();
  sweeper.unref();

  return {
    gateway,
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
        for (const ws of wss.clients) ws.terminate();
        wss.close(() => http.close(() => resolve()));
      }),
  };
}
