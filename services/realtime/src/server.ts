import { createServer, type Server } from "node:http";
import type { IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

import { WebSocketServer, type WebSocket } from "ws";

import { isOriginAllowed, type OriginPolicy } from "./origin";
import { MAX_MESSAGE_BYTES } from "../../../lib/games/aura-flow/constants";
import { Gateway, type GatewayOptions } from "../../../lib/games/aura-flow/engine/gateway";
import type { Connection } from "../../../lib/games/aura-flow/engine/types";
import { secureId } from "../../../lib/games/aura-flow/random";
import { GarabatoHub } from "../../../lib/games/garabato/hub";
import { GARABATO_MAX_MESSAGE_BYTES, GARABATO_PATH } from "../../../lib/games/garabato/protocol";
import { SALA_MAX_MESSAGE_BYTES, SALA_PATH } from "../../../lib/games/sala/protocol";
import { SalaRelay } from "../../../lib/games/sala/relay";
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
  /** Salas con celulares de control (`/sala`). */
  readonly sala: SalaRelay;
  /** Garabato, dibujar y adivinar online (`/garabato`). */
  readonly garabato: GarabatoHub;
  readonly http: Server;
  start(): Promise<number>;
  stop(): Promise<void>;
}

/** Ruta de los sockets de Watch Party; el resto es Aura Flow. */
export const PARTY_PATH = "/party";

/** Lo mínimo que comparten los relays: una sesión por socket que recibe texto. */
interface TextSession {
  receive(raw: string): void;
  close(): void;
}

interface TextEndpoint<M> {
  open(connection: {
    id: string;
    send(message: M): void;
    close(code?: number, reason?: string): void;
  }): TextSession;
}

/**
 * Servicio WebSocket: Aura Flow (un adaptador delgado sobre `Gateway`) y, por ruta, los relays
 * de Watch Party (`/party`), las salas con celulares de control (`/sala`) y Garabato
 * (`/garabato`).
 */
export function createRealtimeServer(options: RealtimeServerOptions): RealtimeServer {
  const gateway = new Gateway(options.gateway);
  const party = new PartyRelay();
  const sala = new SalaRelay();
  const garabato = new GarabatoHub();
  const alive = new WeakMap<WebSocket, boolean>();

  const http = createServer((req, res) => {
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          ok: true,
          rooms: gateway.roomCount,
          parties: party.roomCount,
          salas: sala.roomCount,
          garabatos: garabato.roomCount,
        }),
      );
      return;
    }
    res.writeHead(404).end();
  });

  const verifyClient = ({ origin }: { origin?: string }) =>
    isOriginAllowed(origin || undefined, options);
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES, verifyClient });
  /** Un servidor de sockets por relay, cada uno con su tope de tamaño de mensaje. */
  function relayServer<M>(endpoint: TextEndpoint<M>, maxPayload: number): WebSocketServer {
    const server = new WebSocketServer({ noServer: true, maxPayload, verifyClient });
    server.on("connection", (ws) => {
      alive.set(ws, true);
      const session = endpoint.open({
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
    return server;
  }
  const relays = new Map<string, WebSocketServer>([
    [PARTY_PATH, relayServer(party, 4096)],
    [SALA_PATH, relayServer(sala, SALA_MAX_MESSAGE_BYTES)],
    [GARABATO_PATH, relayServer(garabato, GARABATO_MAX_MESSAGE_BYTES)],
  ]);
  const servers = [wss, ...relays.values()];
  http.on("upgrade", (req, socket, head) => {
    const path = (req.url ?? "/").split("?")[0] ?? "/";
    const target = relays.get(path) ?? wss;
    target.handleUpgrade(req, socket, head, (ws) => target.emit("connection", ws, req));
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
    for (const ws of servers.flatMap((server) => [...server.clients])) {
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
    sala.sweep();
    garabato.sweep();
  }, options.sweepMs ?? 60_000);
  heartbeat.unref();
  sweeper.unref();

  return {
    gateway,
    party,
    sala,
    garabato,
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
        sala.shutdown();
        garabato.shutdown();
        for (const server of servers) for (const ws of server.clients) ws.terminate();
        for (const server of relays.values()) server.close();
        wss.close(() => http.close(() => resolve()));
      }),
  };
}
