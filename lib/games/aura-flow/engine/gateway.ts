import {
  CHECKPOINT_INTERVAL_MS,
  DEFAULT_TIMINGS,
  MAX_MESSAGE_BYTES,
  ROOM_IDLE_MS,
} from "../constants";
import { isBlockedText } from "../moderation";
import { ClientMessageSchema, type ServerMessage, type SettingsPatch } from "../protocol";
import { secureId, secureRoomCode, secureSeed, secureToken } from "../random";
import type { Word } from "../words";
import { DEFAULT_JOIN_GUARD, JoinGuard, type JoinGuardOptions } from "./join-guard";
import { Room } from "./room";
import { TokenBucket } from "./token-bucket";
import { CloseCode, type Connection, type EngineDeps } from "./types";
import { wordsForSettings } from "../words/packs";

export interface GatewayOptions extends EngineDeps {
  /** Lista fija de palabras para todas las salas (tests y Storybook). */
  words?: readonly Word[];
  roomIdleMs: number;
  rateLimit: { capacity: number; refillPerSecond: number; maxViolations: number };
  joinGuard: JoinGuardOptions;
}

export interface Session {
  /** Recibe un mensaje crudo (string JSON u objeto ya parseado). */
  receive(raw: unknown): void;
  /** La conexión se cerró del lado del transporte. */
  close(): void;
}

export function defaultGatewayOptions(overrides: Partial<GatewayOptions> = {}): GatewayOptions {
  return {
    now: () => Date.now(),
    setTimer: (callback, ms) => setTimeout(callback, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    wordsFor: overrides.words ? () => overrides.words! : wordsForSettings,
    timings: DEFAULT_TIMINGS,
    checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
    newSeed: secureSeed,
    newId: secureId,
    newToken: secureToken,
    tokenSecret: secureToken(),
    newRoomCode: secureRoomCode,
    roomIdleMs: ROOM_IDLE_MS,
    rateLimit: { capacity: 120, refillPerSecond: 60, maxViolations: 200 },
    joinGuard: DEFAULT_JOIN_GUARD,
    ...overrides,
  };
}

/**
 * Punto de entrada de las conexiones: valida mensajes, aplica rate limit, enruta la
 * entrada a salas y delega el resto en `Room`. Lo usan el servicio WebSocket y el
 * adaptador en memoria, así ambos comparten exactamente la misma lógica.
 */
export class Gateway {
  private readonly rooms = new Map<string, Room>();
  readonly options: GatewayOptions;
  readonly joinGuard: JoinGuard;

  constructor(options: Partial<GatewayOptions> = {}) {
    this.options = defaultGatewayOptions(options);
    this.joinGuard = new JoinGuard(this.options.joinGuard);
    if (this.options.words?.length === 0)
      throw new Error("Aura Flow necesita al menos una palabra");
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  createRoom(settings: SettingsPatch = {}): Room {
    for (let attempt = 0; attempt < 50; attempt++) {
      const code = this.options.newRoomCode();
      // Ni repetidos ni códigos que formen una mala palabra en la TV.
      if (this.rooms.has(code) || isBlockedText(code)) continue;
      const room = new Room(code, this.options, settings);
      this.rooms.set(code, room);
      return room;
    }
    throw new Error("No se pudo generar un código de sala libre");
  }

  /** Cierra salas inactivas. Devuelve cuántas cerró. */
  sweep(): number {
    const now = this.options.now();
    this.joinGuard.sweep(now);
    let closed = 0;
    for (const [code, room] of this.rooms) {
      if (now - room.lastActivity >= this.options.roomIdleMs) {
        room.close("idle");
        this.rooms.delete(code);
        closed++;
      }
    }
    return closed;
  }

  shutdown(): void {
    for (const room of this.rooms.values()) room.close("shutdown");
    this.rooms.clear();
  }

  open(conn: Connection): Session {
    let room: Room | null = null;
    let violations = 0;
    const bucket = new TokenBucket(
      this.options.rateLimit.capacity,
      this.options.rateLimit.refillPerSecond,
      this.options.now(),
    );
    const send = (message: ServerMessage) => conn.send(message);
    const error = (code: Extract<ServerMessage, { type: "error" }>["code"], message: string) =>
      send({ type: "error", code, message });

    const receive = (raw: unknown) => {
      if (!bucket.take(this.options.now())) {
        violations++;
        if (violations === 1) error("rate_limited", "Demasiados mensajes");
        if (violations > this.options.rateLimit.maxViolations) conn.close(CloseCode.abuse, "Abuso");
        return;
      }
      let data = raw;
      if (typeof raw === "string") {
        if (raw.length > MAX_MESSAGE_BYTES)
          return error("invalid_message", "Mensaje demasiado grande");
        try {
          data = JSON.parse(raw);
        } catch {
          return error("invalid_message", "JSON inválido");
        }
      }
      const parsed = ClientMessageSchema.safeParse(data);
      if (!parsed.success) return error("invalid_message", "Mensaje inválido");
      const message = parsed.data;

      switch (message.type) {
        case "ping":
          return send({ type: "pong", t: message.t, serverNow: this.options.now() });
        case "room.create": {
          if (room) return error("already_in_room", "Esta conexión ya está en una sala");
          room = this.createRoom(message.settings);
          room.attachBoard(conn);
          return;
        }
        case "board.attach":
        case "join":
        case "resume": {
          if (room) return error("already_in_room", "Esta conexión ya está en una sala");
          const now = this.options.now();
          const origin = conn.remote ?? conn.id;
          const wait = this.joinGuard.retryAfter(origin, now);
          if (wait > 0) {
            return error(
              "too_many_attempts",
              `Demasiados intentos: probá de nuevo en ${Math.ceil(wait / 60_000)} min`,
            );
          }
          const target = this.rooms.get(message.code);
          if (!target) {
            this.joinGuard.fail(origin, now);
            return error("room_not_found", "No existe una sala con ese código");
          }
          if (message.type === "board.attach") {
            if (target.attachBoard(conn, message.token)) room = target;
            else this.joinGuard.fail(origin, now);
          } else if (message.type === "join") {
            if (target.join(conn, message.name, message.color)) room = target;
          } else if (target.resume(conn, message.token)) {
            room = target;
          } else {
            this.joinGuard.fail(origin, now);
          }
          return;
        }
        default:
          if (!room) return error("not_in_room", "Primero entrá a una sala");
          room.handle(conn, message);
      }
    };

    return {
      receive,
      close: () => {
        room?.disconnect(conn);
        room = null;
      },
    };
  }
}
