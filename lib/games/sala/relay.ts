import {
  parseClientMessage,
  SALA_COLORS,
  SALA_INPUTS_PER_SECOND,
  SALA_MAX_PLAYERS,
  SALA_STATES_PER_SECOND,
  type SalaError,
  type SalaRoom,
  type SalaServerMessage,
} from "./protocol";
import { isBlockedText } from "../aura-flow/moderation";
import { secureId, secureRoomCode, secureToken } from "../aura-flow/random";

export interface SalaConnection {
  readonly id: string;
  send(message: SalaServerMessage): void;
  close(code?: number, reason?: string): void;
}

export interface SalaSession {
  receive(raw: string): void;
  close(): void;
}

interface Seat {
  id: string;
  token: string;
  name: string;
  color: string;
  connection: SalaConnection | null;
  /** Último estado privado que le mandó la pantalla. */
  mine: { data: unknown } | null;
  times: number[];
}

interface Room {
  code: string;
  game: string;
  hostToken: string;
  host: SalaConnection | null;
  /** Cuándo se cortó la pantalla (ms). */
  hostAway: number | null;
  hostTimes: number[];
  seats: Map<string, Seat>;
  shared: { data: unknown } | null;
  lastActive: number;
}

/** Cuánto se espera a una pantalla que se desconectó (cambia de juego, se recargó, se durmió). */
export const SALA_HOST_GRACE_MS = 120_000;
/** Otra pestaña o dispositivo tomó este lugar. */
export const SALA_CLOSE_REPLACED = 4001;

export interface SalaRelayOptions {
  now?: () => number;
  code?: () => string;
  /** Una sala sin movimiento se cierra a los 30 minutos. */
  roomIdleMs?: number;
  maxRooms?: number;
}

type Role = { room: Room; seat: Seat | null };

/**
 * Relay de las salas con celulares de control (corre en el servicio realtime, en `/sala`).
 * No conoce ningún juego: la pantalla es la autoridad y el relay reenvía entradas y estados,
 * guarda los lugares (para reconectarse con el token) y el último estado para quien vuelve.
 */
export class SalaRelay {
  private readonly rooms = new Map<string, Room>();
  private readonly now: () => number;
  private readonly code: () => string;
  private readonly roomIdleMs: number;
  private readonly maxRooms: number;

  constructor(options: SalaRelayOptions = {}) {
    this.now = options.now ?? Date.now;
    this.code = options.code ?? secureRoomCode;
    this.roomIdleMs = options.roomIdleMs ?? 30 * 60_000;
    this.maxRooms = options.maxRooms ?? 5000;
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  open(connection: SalaConnection): SalaSession {
    let role: Role | null = null;
    const fail = (reason: SalaError) => connection.send({ t: "error", reason });
    /** Suelta el lugar sin cerrarlo: la persona puede volver con su token. */
    const detach = () => {
      if (!role) return;
      const { room, seat } = role;
      role = null;
      if (seat) {
        if (seat.connection !== connection) return;
        seat.connection = null;
      } else {
        if (room.host !== connection) return;
        room.host = null;
        room.hostAway = this.now();
      }
      this.broadcast(room);
    };

    return {
      receive: (raw) => {
        const message = parseClientMessage(raw);
        if (!message) return fail("invalid");
        if (message.t === "host") {
          detach();
          role = this.host(connection, message.game, message.resume, fail);
          return;
        }
        if (message.t === "join") {
          detach();
          role = this.join(connection, message.code, message.name, message.token, fail);
          return;
        }
        if (!role) return;
        const { room, seat } = role;
        // La sala pudo cerrarse (venció, la cerró la pantalla) con este socket todavía abierto.
        if (this.rooms.get(room.code) !== room) {
          role = null;
          return;
        }
        const at = this.now();
        room.lastActive = at;
        switch (message.t) {
          case "input": {
            if (!seat) return;
            if (!allow(seat.times, at, SALA_INPUTS_PER_SECOND)) return fail("slow-down");
            room.host?.send({ t: "input", from: seat.id, data: message.data });
            return;
          }
          case "state": {
            if (seat) return;
            if (!allow(room.hostTimes, at, SALA_STATES_PER_SECOND)) return fail("slow-down");
            if (message.to) {
              const target = room.seats.get(message.to);
              if (!target) return;
              target.mine = { data: message.data };
              target.connection?.send({ t: "state", scope: "you", data: message.data });
            } else {
              room.shared = { data: message.data };
              for (const other of room.seats.values()) {
                other.connection?.send({ t: "state", scope: "all", data: message.data });
              }
            }
            return;
          }
          case "kick": {
            if (seat) return;
            const target = room.seats.get(message.id);
            if (!target) return;
            room.seats.delete(target.id);
            target.connection?.send({ t: "ended" });
            target.connection = null;
            this.broadcast(room);
            return;
          }
          case "leave": {
            if (!seat) return;
            role = null;
            room.seats.delete(seat.id);
            this.broadcast(room);
            return;
          }
          case "end": {
            if (seat) return;
            role = null;
            this.end(room);
            return;
          }
        }
      },
      close: detach,
    };
  }

  private host(
    connection: SalaConnection,
    game: string,
    resume: { code: string; token: string } | undefined,
    fail: (reason: SalaError) => void,
  ): Role | null {
    let room = resume ? this.rooms.get(resume.code) : undefined;
    if (room && resume && room.hostToken === resume.token) {
      if (room.host && room.host !== connection) {
        room.host.close(SALA_CLOSE_REPLACED, "La sala se abrió en otra pantalla");
      }
      if (room.game !== game) {
        // Otro juego: el estado del anterior ya no sirve.
        room.game = game;
        room.shared = null;
        for (const seat of room.seats.values()) seat.mine = null;
      }
    } else {
      if (this.rooms.size >= this.maxRooms) this.sweep();
      if (this.rooms.size >= this.maxRooms) {
        fail("busy");
        return null;
      }
      let code = this.code();
      for (let tries = 0; this.rooms.has(code) && tries < 20; tries++) code = this.code();
      if (this.rooms.has(code)) {
        fail("busy");
        return null;
      }
      room = {
        code,
        game,
        hostToken: secureToken(),
        host: null,
        hostAway: null,
        hostTimes: [],
        seats: new Map(),
        shared: null,
        lastActive: this.now(),
      };
      this.rooms.set(code, room);
    }
    room.host = connection;
    room.hostAway = null;
    room.lastActive = this.now();
    connection.send({
      t: "welcome",
      code: room.code,
      you: { id: "host", token: room.hostToken, host: true },
    });
    this.broadcast(room);
    return { room, seat: null };
  }

  private join(
    connection: SalaConnection,
    code: string,
    name: string,
    token: string | undefined,
    fail: (reason: SalaError) => void,
  ): Role | null {
    const room = this.rooms.get(code);
    if (!room) {
      fail("not-found");
      return null;
    }
    let seat = token ? [...room.seats.values()].find((s) => s.token === token) : undefined;
    if (seat) {
      if (seat.connection && seat.connection !== connection) {
        seat.connection.close(SALA_CLOSE_REPLACED, "Entraste desde otro dispositivo");
      }
    } else {
      if (isBlockedText(name)) {
        fail("name");
        return null;
      }
      if (room.seats.size >= SALA_MAX_PLAYERS) {
        fail("full");
        return null;
      }
      const used = new Set([...room.seats.values()].map((s) => s.color));
      seat = {
        id: secureId(),
        token: secureToken(),
        name,
        color: SALA_COLORS.find((color) => !used.has(color)) ?? SALA_COLORS[0],
        connection: null,
        mine: null,
        times: [],
      };
      room.seats.set(seat.id, seat);
    }
    seat.connection = connection;
    room.lastActive = this.now();
    connection.send({
      t: "welcome",
      code: room.code,
      you: { id: seat.id, token: seat.token, host: false },
    });
    this.broadcast(room);
    if (room.shared) connection.send({ t: "state", scope: "all", data: room.shared.data });
    if (seat.mine) connection.send({ t: "state", scope: "you", data: seat.mine.data });
    return { room, seat };
  }

  private view(room: Room): SalaRoom {
    return {
      code: room.code,
      game: room.game,
      host: room.host !== null,
      players: [...room.seats.values()].map((seat) => ({
        id: seat.id,
        name: seat.name,
        color: seat.color,
        connected: seat.connection !== null,
      })),
    };
  }

  private broadcast(room: Room): void {
    const message: SalaServerMessage = { t: "room", room: this.view(room) };
    room.host?.send(message);
    for (const seat of room.seats.values()) seat.connection?.send(message);
  }

  private end(room: Room): void {
    this.rooms.delete(room.code);
    for (const seat of room.seats.values()) seat.connection?.send({ t: "ended" });
    room.host?.send({ t: "ended" });
  }

  /** Cierra las salas sin movimiento y las de una pantalla que no volvió. */
  sweep(): void {
    const now = this.now();
    for (const room of [...this.rooms.values()]) {
      const idle = now - room.lastActive >= this.roomIdleMs;
      const abandoned = room.hostAway !== null && now - room.hostAway >= SALA_HOST_GRACE_MS;
      if (idle || abandoned) this.end(room);
    }
  }

  shutdown(): void {
    for (const room of this.rooms.values()) {
      room.host?.close(1001, "servicio reiniciando");
      for (const seat of room.seats.values()) seat.connection?.close(1001, "servicio reiniciando");
    }
    this.rooms.clear();
  }
}

/** Tope por segundo: anota el mensaje si entra. */
function allow(times: number[], at: number, perSecond: number): boolean {
  while (times.length > 0 && at - (times[0] ?? 0) >= 1000) times.shift();
  if (times.length >= perSecond) return false;
  times.push(at);
  return true;
}
