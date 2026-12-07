import { BoardLog } from "../board-log";
import { GUESSES_PER_SECOND, MAX_SAVED_DRAWINGS } from "../constants";
import type {
  CheckpointReason,
  ClientMessage,
  ErrorCode,
  GameEventMessage,
  ServerMessage,
  SettingsPatch,
  Stroke,
  StrokeChunk,
} from "../protocol";
import {
  canDraw,
  createRoomState,
  nextDeadline,
  reduce,
  viewFor,
  type Actor,
  type Audience,
  type Command,
  type RoomState,
  type Transition,
} from "../state-machine";
import { PhoneRelay } from "./phone-relay";
import { TokenBucket } from "./token-bucket";
import { TokenSigner } from "./tokens";
import { CloseCode, type Connection, type EngineDeps, type TimerHandle } from "./types";
import { timingSafeEqual } from "../crypto/hmac";

type Member = { kind: "board" } | { kind: "player"; playerId: string };

/** Mensajes que se procesan dentro de una sala (no incluye los de entrada). */
export type InRoomMessage = Exclude<
  ClientMessage,
  { type: "ping" | "room.create" | "board.attach" | "join" | "resume" }
>;

/**
 * Una sala en ejecución: envuelve la máquina de estados pura y se ocupa de lo impuro
 * (conexiones, tokens de reconexión, timers, relay de trazos y checkpoints).
 */
export class Room {
  private state: RoomState;
  private readonly board = new BoardLog();
  private readonly members = new Map<Connection, Member>();
  private readonly playerConnections = new Map<string, Connection>();
  private readonly tokens = new Map<string, string>();
  private readonly boardToken: string;
  private readonly signer: TokenSigner;
  private phaseTimer: TimerHandle | null = null;
  private checkpointTimer: TimerHandle | null = null;
  private checkpointedVersion = 0;
  private lastActivityAt: number;
  private disposed = false;
  /** Intentos por jugador: hasta 3 por segundo (anti-spam en la TV). */
  private readonly guessBuckets = new Map<string, TokenBucket>();
  /** Dibujo final de cada ronda de la partida (no anuladas), ya codificado para la red. */
  private readonly drawings = new Map<number, Stroke[]>();
  /** Lotes de trazo hacia los celulares de quienes adivinan, de a dos (ver `phone-relay`). */
  private readonly phoneRelay: PhoneRelay;

  constructor(
    readonly code: string,
    private readonly deps: EngineDeps,
    settings: SettingsPatch = {},
  ) {
    this.state = createRoomState(code, deps.newSeed(), settings);
    this.signer = new TokenSigner(deps.tokenSecret);
    this.phoneRelay = new PhoneRelay((chunk) => this.relayToPhones(chunk), deps);
    this.boardToken = this.signer.issue("board", code, deps.newToken());
    this.lastActivityAt = deps.now();
    this.scheduleCheckpoint();
  }

  get snapshot(): Readonly<RoomState> {
    return this.state;
  }

  get connectionCount(): number {
    return this.members.size;
  }

  get lastActivity(): number {
    return this.lastActivityAt;
  }

  /** Tamaño de las estructuras en memoria (diagnóstico y pruebas de estabilidad). */
  get footprint() {
    return {
      members: this.members.size,
      tokens: this.tokens.size,
      guessBuckets: this.guessBuckets.size,
      drawings: this.drawings.size,
      strokes: this.board.strokeCount,
      history: this.state.history.length,
    };
  }

  // ── Entrada a la sala ─────────────────────────────────────────────────────

  /**
   * Conecta una pantalla anfitriona. Quien crea la sala no necesita token; para volver
   * (recarga, caída de red) hay que presentar el que se entregó en el `welcome`.
   */
  attachBoard(conn: Connection, token: string | null = null): boolean {
    if (
      token !== null &&
      !(this.signer.verify(token, "board", this.code) && timingSafeEqual(token, this.boardToken))
    ) {
      this.sendError(conn, "invalid_token", "La pantalla no pertenece a esta sala");
      return false;
    }
    this.touch();
    this.members.set(conn, { kind: "board" });
    conn.send({
      type: "welcome",
      role: "board",
      code: this.code,
      playerId: null,
      token: this.boardToken,
    });
    this.sendState(conn);
    this.sendSync(conn);
    return true;
  }

  join(conn: Connection, name: string, color: number): boolean {
    this.touch();
    const playerId = this.deps.newId();
    const ok = this.apply({ type: "player.join", playerId, name, color }, conn, (transition) => {
      // Registrar la conexión antes de difundir el estado, para que el nuevo jugador lo reciba.
      if (transition.error) return;
      const token = this.signer.issue("player", this.code, this.deps.newToken());
      this.tokens.set(token, playerId);
      this.members.set(conn, { kind: "player", playerId });
      this.playerConnections.set(playerId, conn);
      conn.send({ type: "welcome", role: "player", code: this.code, playerId, token });
      this.sendSync(conn);
    });
    return ok;
  }

  resume(conn: Connection, token: string): boolean {
    this.touch();
    // Primero la firma: un token inventado o de otra sala ni siquiera se busca.
    const playerId = this.signer.verify(token, "player", this.code)
      ? this.tokens.get(token)
      : undefined;
    if (!playerId || !this.state.players.some((p) => p.id === playerId)) {
      this.sendError(conn, "invalid_token", "La sesión expiró: volvé a entrar con el código");
      return false;
    }
    const previous = this.playerConnections.get(playerId);
    if (previous && previous !== conn) {
      this.members.delete(previous);
      previous.close(CloseCode.replaced, "Sesión abierta en otra conexión");
    }
    this.members.set(conn, { kind: "player", playerId });
    this.playerConnections.set(playerId, conn);
    conn.send({ type: "welcome", role: "player", code: this.code, playerId, token });
    this.sendSync(conn);
    const changed = this.state.players.find((p) => p.id === playerId)?.connected === false;
    if (changed) this.apply({ type: "player.connection", playerId, connected: true }, conn);
    else this.sendState(conn);
    return true;
  }

  disconnect(conn: Connection): void {
    const member = this.members.get(conn);
    if (!member) return;
    this.members.delete(conn);
    this.touch();
    if (member.kind === "player" && this.playerConnections.get(member.playerId) === conn) {
      this.playerConnections.delete(member.playerId);
      this.apply({ type: "player.connection", playerId: member.playerId, connected: false }, conn);
    }
  }

  // ── Mensajes dentro de la sala ────────────────────────────────────────────

  handle(conn: Connection, message: InRoomMessage): void {
    const member = this.members.get(conn);
    if (!member) {
      this.sendError(conn, "not_in_room", "Primero entrá a una sala");
      return;
    }
    this.touch();
    const actor: Actor =
      member.kind === "board" ? { kind: "board" } : { kind: "player", id: member.playerId };
    const playerId = member.kind === "player" ? member.playerId : null;
    const asPlayer = (build: (id: string) => Command | null) => {
      if (!playerId) {
        this.sendError(conn, "unknown_player", "La pantalla anfitriona no juega");
        return;
      }
      const command = build(playerId);
      if (command) this.apply(command, conn);
    };

    switch (message.type) {
      case "settings.update":
        this.apply({ type: "settings.update", by: actor, settings: message.settings }, conn);
        return;
      case "game.start":
        this.apply({ type: "game.start", by: actor }, conn);
        return;
      case "player.kick":
        this.apply({ type: "player.kick", by: actor, playerId: message.playerId }, conn);
        return;
      case "profile.update":
        asPlayer((id) => ({
          type: "profile.update",
          playerId: id,
          name: message.name,
          color: message.color,
        }));
        return;
      case "word.choose":
        asPlayer((id) => ({ type: "word.choose", playerId: id, index: message.index }));
        return;
      case "word.pass":
        asPlayer((id) => ({ type: "word.pass", playerId: id }));
        return;
      case "guess":
        asPlayer((id) => {
          if (!this.guessBucket(id).take(this.deps.now())) {
            this.sendError(conn, "rate_limited", "Más despacio: hasta 3 intentos por segundo");
            return null;
          }
          return { type: "guess", playerId: id, text: message.text };
        });
        return;
      case "hint.use":
        asPlayer((id) => ({ type: "hint.use", playerId: id }));
        return;
      case "cheat.report":
        asPlayer((id) => ({ type: "cheat.report", playerId: id }));
        return;
      case "leave":
        asPlayer((id) => ({ type: "player.leave", playerId: id }));
        return;
      case "drawing.vote":
        asPlayer((id) => ({ type: "drawing.vote", playerId: id, round: message.round }));
        return;
      case "drawing.get":
        if (this.state.phase !== "RESULTS") {
          this.sendError(conn, "bad_phase", "Los dibujos se ven al final de la partida");
          return;
        }
        conn.send({
          type: "drawing",
          round: message.round,
          strokes: this.drawings.get(message.round) ?? [],
        });
        return;
      case "stroke.chunk":
      case "stroke.end":
      case "stroke.undo":
      case "board.clear":
        this.handleStroke(conn, playerId, message);
        return;
    }
  }

  private handleStroke(
    conn: Connection,
    playerId: string | null,
    message: Extract<
      InRoomMessage,
      { type: "stroke.chunk" | "stroke.end" | "stroke.undo" | "board.clear" }
    >,
  ): void {
    if (!playerId || !canDraw(this.state, playerId)) {
      this.sendError(conn, "not_drawer", "Solo quien dibuja puede usar la pizarra");
      return;
    }
    switch (message.type) {
      case "stroke.chunk": {
        const result = this.board.append(message.chunk);
        if (result === "accepted") {
          // La TV, al instante; los celulares, de a dos lotes.
          for (const [member, info] of this.members) {
            if (info.kind === "board") member.send({ type: "stroke.relay", chunk: message.chunk });
          }
          this.phoneRelay.push(message.chunk);
        } else if (result === "rejected") {
          this.sendError(conn, "stroke_rejected", "Trazo inválido o tablero lleno");
        }
        return;
      }
      case "stroke.end":
        if (this.board.end(message.strokeId)) {
          this.broadcast({ type: "stroke.ended", strokeId: message.strokeId }, conn);
        }
        return;
      case "stroke.undo":
        if (this.board.undo() !== null) this.broadcastCheckpoint("undo");
        return;
      case "board.clear":
        this.board.clear();
        this.broadcastCheckpoint("clear");
        return;
    }
  }

  // ── Ciclo de vida ─────────────────────────────────────────────────────────

  close(reason: "idle" | "shutdown"): void {
    if (this.disposed) return;
    this.disposed = true;
    this.phoneRelay.dispose();
    if (this.phaseTimer !== null) this.deps.clearTimer(this.phaseTimer);
    if (this.checkpointTimer !== null) this.deps.clearTimer(this.checkpointTimer);
    for (const conn of [...this.members.keys()]) {
      conn.send({ type: "room.closed", reason });
      conn.close(CloseCode.roomClosed, "Sala cerrada");
    }
    this.members.clear();
    this.playerConnections.clear();
    this.tokens.clear();
  }

  // ── Núcleo ────────────────────────────────────────────────────────────────

  /**
   * Aplica un comando a la máquina. `beforeBroadcast` corre tras actualizar el estado y
   * antes de difundirlo (lo usa `join` para registrar la conexión nueva).
   */
  private apply(
    command: Command,
    origin: Connection | null,
    beforeBroadcast?: (transition: Transition) => void,
  ): boolean {
    if (this.disposed) return false;
    const transition = reduce(this.state, command, {
      now: this.deps.now(),
      words: this.deps.wordsFor(this.state.settings),
      timings: this.deps.timings,
    });
    beforeBroadcast?.(transition);
    if (transition.error) {
      if (origin) this.sendError(origin, transition.error.code, transition.error.message);
      return false;
    }
    const changed = transition.state !== this.state;
    const previous = this.state;
    this.state = transition.state;
    this.trackDrawings(previous, this.state);

    for (const event of transition.events) this.deliver(event.to, event.msg);
    for (const playerId of transition.removedPlayerIds)
      this.evict(playerId, command.type === "player.kick");
    if (transition.boardReset) {
      this.board.clear();
      this.broadcastCheckpoint("reset");
    }
    if (changed) this.broadcastState();
    this.reschedule();
    return true;
  }

  /**
   * Guarda el dibujo al revelar cada ronda (antes de que la ronda siguiente limpie el
   * tablero), los descarta al empezar otra partida y avisa el fin de partida a la meta.
   */
  private trackDrawings(previous: RoomState, next: RoomState): void {
    if (previous.phase === next.phase) return;
    if (
      next.phase === "ROUND_INTRO" &&
      (previous.phase === "LOBBY" || previous.phase === "RESULTS")
    ) {
      this.drawings.clear();
    }
    if (next.phase === "REVEAL" && next.round && next.round.outcome !== "voided") {
      if (this.board.strokeCount > 0) this.drawings.set(next.round.index, this.board.snapshot());
      while (this.drawings.size > MAX_SAVED_DRAWINGS) {
        this.drawings.delete(Math.min(...this.drawings.keys()));
      }
    }
    if (next.phase === "RESULTS" && next.result) {
      this.deps.onGameEnded?.({
        code: this.code,
        endedAt: this.deps.now(),
        result: next.result,
        players: next.players.map((p) => ({
          playerId: p.id,
          accountId: null,
          connected: p.connected,
        })),
      });
    }
  }

  private evict(playerId: string, kicked: boolean): void {
    for (const [token, id] of this.tokens) if (id === playerId) this.tokens.delete(token);
    this.guessBuckets.delete(playerId);
    const conn = this.playerConnections.get(playerId);
    this.playerConnections.delete(playerId);
    if (conn) {
      this.members.delete(conn);
      conn.close(
        kicked ? CloseCode.kicked : CloseCode.left,
        kicked ? "Expulsado" : "Saliste de la sala",
      );
    }
  }

  private reschedule(): void {
    if (this.phaseTimer !== null) {
      this.deps.clearTimer(this.phaseTimer);
      this.phaseTimer = null;
    }
    const deadline = nextDeadline(this.state);
    if (deadline === null) return;
    const delay = Math.max(1, deadline - this.deps.now());
    this.phaseTimer = this.deps.setTimer(() => {
      this.phaseTimer = null;
      this.apply({ type: "tick" }, null);
    }, delay);
  }

  private scheduleCheckpoint(): void {
    this.checkpointTimer = this.deps.setTimer(() => {
      if (this.disposed) return;
      // Red de seguridad para la TV (la pantalla que todos miran). Los celulares reciben el
      // tablero completo al entrar, reconectarse, deshacer o limpiar; mandárselo también
      // cada 5 s multiplicaba el tráfico de la sala sin necesidad (WebSocket no pierde lotes).
      if (this.state.phase === "DRAWING" && this.board.version !== this.checkpointedVersion) {
        this.checkpointedVersion = this.board.version;
        const message = {
          type: "board.checkpoint",
          reason: "sync",
          strokes: this.board.snapshot(),
        } as const;
        for (const [conn, member] of this.members) if (member.kind === "board") conn.send(message);
      }
      this.scheduleCheckpoint();
    }, this.deps.checkpointIntervalMs);
  }

  private touch(): void {
    this.lastActivityAt = this.deps.now();
  }

  // ── Envío ─────────────────────────────────────────────────────────────────

  private viewerOf(member: Member) {
    return member.kind === "board"
      ? ({ kind: "board" } as const)
      : ({ kind: "player", id: member.playerId } as const);
  }

  private sendState(conn: Connection): void {
    const member = this.members.get(conn);
    if (!member) return;
    conn.send({
      type: "room.state",
      view: viewFor(this.state, this.viewerOf(member), this.deps.now()),
    });
  }

  private broadcastState(): void {
    this.phoneRelay.flush();
    const now = this.deps.now();
    for (const [conn, member] of this.members) {
      conn.send({ type: "room.state", view: viewFor(this.state, this.viewerOf(member), now) });
    }
  }

  private broadcastCheckpoint(reason: CheckpointReason): void {
    this.checkpointedVersion = this.board.version;
    this.broadcast({ type: "board.checkpoint", reason, strokes: this.board.snapshot() });
  }

  private broadcast(message: ServerMessage, except?: Connection): void {
    // Lo pendiente sale antes que cualquier otro mensaje (fin de trazo, checkpoint, eventos).
    this.phoneRelay.flush();
    for (const conn of this.members.keys()) if (conn !== except) conn.send(message);
  }

  private sendSync(conn: Connection): void {
    this.phoneRelay.flush();
    conn.send({ type: "board.checkpoint", reason: "sync", strokes: this.board.snapshot() });
  }

  private relayToPhones(chunk: StrokeChunk): void {
    const drawerId = this.state.round?.drawerId;
    for (const [conn, member] of this.members) {
      if (member.kind === "player" && member.playerId !== drawerId) {
        conn.send({ type: "stroke.relay", chunk });
      }
    }
  }

  private deliver(to: Audience, message: GameEventMessage): void {
    this.phoneRelay.flush();
    if (to.kind === "all") this.broadcast(message);
    else this.playerConnections.get(to.id)?.send(message);
  }

  private guessBucket(playerId: string): TokenBucket {
    let bucket = this.guessBuckets.get(playerId);
    if (!bucket) {
      bucket = new TokenBucket(GUESSES_PER_SECOND, GUESSES_PER_SECOND, this.deps.now());
      this.guessBuckets.set(playerId, bucket);
    }
    return bucket;
  }

  private sendError(conn: Connection, code: ErrorCode, message: string): void {
    conn.send({ type: "error", code, message });
  }
}
