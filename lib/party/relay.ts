import {
  parseClientMessage,
  PARTY_MAX_MEMBERS,
  REACTIONS_PER_SECOND,
  type PartyMember,
  type PartyServerMessage,
  type PlaybackState,
} from "./protocol";

export interface PartyConnection {
  readonly id: string;
  send(message: PartyServerMessage): void;
  close(code?: number, reason?: string): void;
}

interface Seat {
  connection: PartyConnection;
  member: PartyMember;
  /** Reacciones del último segundo. */
  reactions: number[];
}

interface Room {
  code: string;
  hostId: string;
  seats: Map<string, Seat>;
  state: PlaybackState | null;
  lastActive: number;
  /** El anfitrión perdió la conexión (ms): tiene `HOST_GRACE_MS` para volver. */
  hostAway: number | null;
}

/** Cuánto se espera a un anfitrión que se desconectó sin salir (un corte de red, la TV en reposo). */
export const HOST_GRACE_MS = 20_000;

export interface PartyRelayOptions {
  now?: () => number;
  /** Una sala sin movimiento se cierra a los 30 minutos. */
  roomIdleMs?: number;
  /** Salas abiertas a la vez como máximo. */
  maxRooms?: number;
}

export interface PartySession {
  receive(raw: string): void;
  close(): void;
}

/**
 * Relay de Watch Party (corre en el servicio realtime). Sin persistencia: el anfitrión abre la
 * sala al entrar, los invitados se suman con el código y, si el anfitrión se va, la sala
 * termina. Solo el anfitrión puede publicar el estado; las reacciones tienen tope.
 */
export class PartyRelay {
  private readonly rooms = new Map<string, Room>();
  private readonly now: () => number;
  private readonly roomIdleMs: number;
  private readonly maxRooms: number;

  constructor(options: PartyRelayOptions = {}) {
    this.now = options.now ?? Date.now;
    this.roomIdleMs = options.roomIdleMs ?? 30 * 60_000;
    this.maxRooms = options.maxRooms ?? 5000;
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  open(connection: PartyConnection): PartySession {
    let room: Room | null = null;
    /** `explicit`: salió (si era el anfitrión, la sala termina); si no, se cortó. */
    const leave = (explicit: boolean) => {
      if (!room) return;
      const current = room;
      room = null;
      const seat = current.seats.get(connection.id);
      current.seats.delete(connection.id);
      if (seat?.member.host) {
        if (explicit) {
          this.end(current);
          return;
        }
        current.hostAway = this.now();
      }
      this.broadcastPresence(current);
    };
    return {
      receive: (raw) => {
        const message = parseClientMessage(raw);
        if (!message) {
          connection.send({ t: "error", reason: "invalid" });
          return;
        }
        if (message.t === "join") {
          if (room) leave(true);
          room = this.join(connection, message.code, message.member);
          return;
        }
        if (!room) return;
        room.lastActive = this.now();
        const seat = room.seats.get(connection.id);
        if (!seat) return;
        if (message.t === "state") {
          if (!seat.member.host) return;
          room.state = message.state;
          for (const other of room.seats.values()) {
            if (other !== seat) other.connection.send({ t: "state", state: message.state });
          }
        } else if (message.t === "react") {
          const at = this.now();
          seat.reactions = seat.reactions.filter((time) => at - time < 1000);
          if (seat.reactions.length >= REACTIONS_PER_SECOND) {
            connection.send({ t: "error", reason: "slow-down" });
            return;
          }
          seat.reactions.push(at);
          for (const other of room.seats.values()) {
            other.connection.send({ t: "react", from: seat.member.id, kind: message.kind });
          }
        } else if (message.t === "leave") {
          leave(true);
        }
      },
      close: () => leave(false),
    };
  }

  private join(connection: PartyConnection, code: string, member: PartyMember): Room | null {
    let room = this.rooms.get(code);
    if (member.host) {
      if (room && !(room.hostAway !== null && room.hostId === member.id)) {
        connection.send({ t: "error", reason: "taken" });
        return null;
      }
      if (room) {
        room.hostAway = null;
      } else {
        if (this.rooms.size >= this.maxRooms) this.sweep(true);
        room = {
          code,
          hostId: member.id,
          seats: new Map(),
          state: null,
          lastActive: this.now(),
          hostAway: null,
        };
        this.rooms.set(code, room);
      }
    } else if (!room) {
      connection.send({ t: "error", reason: "not-found" });
      return null;
    } else if (room.seats.size >= PARTY_MAX_MEMBERS) {
      connection.send({ t: "error", reason: "full" });
      return null;
    }
    room.seats.set(connection.id, { connection, member, reactions: [] });
    room.lastActive = this.now();
    this.broadcastPresence(room);
    if (room.state && !member.host) connection.send({ t: "state", state: room.state });
    return room;
  }

  private broadcastPresence(room: Room): void {
    const members = [...room.seats.values()].map((seat) => seat.member);
    for (const seat of room.seats.values()) seat.connection.send({ t: "presence", members });
  }

  private end(room: Room): void {
    for (const seat of room.seats.values()) seat.connection.send({ t: "ended" });
    this.rooms.delete(room.code);
  }

  /**
   * Cierra las salas sin movimiento y las de un anfitrión que no volvió (con `force`, también
   * la más vieja si no hay lugar).
   */
  sweep(force = false): void {
    const now = this.now();
    for (const room of [...this.rooms.values()]) {
      const idle = now - room.lastActive >= this.roomIdleMs;
      const abandoned = room.hostAway !== null && now - room.hostAway >= HOST_GRACE_MS;
      if (idle || abandoned) this.end(room);
    }
    if (force && this.rooms.size >= this.maxRooms) {
      const oldest = [...this.rooms.values()].sort((a, b) => a.lastActive - b.lastActive)[0];
      if (oldest) this.rooms.delete(oldest.code);
    }
  }

  shutdown(): void {
    for (const room of this.rooms.values()) {
      for (const seat of room.seats.values()) seat.connection.close(1001, "servicio reiniciando");
    }
    this.rooms.clear();
  }
}
