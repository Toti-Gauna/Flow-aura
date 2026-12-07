import { MAX_NAME_LENGTH } from "../constants";
import type { CloseCode } from "../engine/types";
import type {
  ClientMessage,
  ErrorCode,
  GameEventMessage,
  RoomView,
  ServerMessage,
  SettingsPatch,
  Stroke,
} from "../protocol";
import { storageKeys, type KeyValueStore } from "./storage";
import { Emitter, type RealtimeTransport, type TransportStatus } from "../realtime/transport";
import { BoardModel } from "../stroke/board-model";

/**
 * Cliente de sala para la TV y los celulares. Sobre un `RealtimeTransport` se ocupa de:
 * entrar (crear, unirse, reanudar), guardar los tokens para sobrevivir recargas y caídas,
 * reidentificarse solo al reconectar, corregir el reloj contra el servidor y detectar los
 * finales de sesión (expulsión, salida, sala cerrada, sesión abierta en otro lado).
 */

export type ClientStage = "connecting" | "entry" | "joining" | "in-room" | "ended";

export type EndReason =
  | "kicked"
  | "left"
  | "room_closed"
  | "room_not_found"
  | "replaced"
  | "abuse"
  | "blocked"
  | "connection_lost";

export interface ClientError {
  code: ErrorCode;
  message: string;
}

/** Lo que pasó en la ronda actual, para la columna de intentos de la TV y el celular. */
export type FeedEntry =
  | { id: number; kind: "guess"; playerId: string; text: string; near: boolean }
  | { id: number; kind: "solved"; playerId: string; points: number }
  | { id: number; kind: "hint"; mask: string }
  | { id: number; kind: "passed" }
  | { id: number; kind: "cheat"; count: number; needed: number };

/** Entradas que se guardan por ronda (las más viejas se descartan). */
const FEED_LIMIT = 40;

export interface AuraFlowClientState {
  connection: TransportStatus;
  stage: ClientStage;
  code: string | null;
  role: "board" | "player" | null;
  playerId: string | null;
  view: RoomView | null;
  /** Último error de una acción (se limpia con la siguiente acción). */
  error: ClientError | null;
  ended: EndReason | null;
  /** Reloj del servidor − reloj local, en ms. */
  clockOffsetMs: number;
  /** Intentos y sucesos de la ronda en curso (se vacía al cambiar de ronda). */
  feed: readonly FeedEntry[];
  /** Dibujos finales pedidos con `requestDrawing` (resultados), por índice de ronda. */
  drawings: Readonly<Record<number, readonly Stroke[]>>;
}

export type ClientEvent = GameEventMessage | { type: "error"; error: ClientError };

export type Intent = { kind: "board" } | { kind: "player"; code: string };

/** Mensajes que la UI puede mandar estando dentro de una sala. */
export type InRoomMessage = Exclude<
  ClientMessage,
  { type: "ping" | "room.create" | "board.attach" | "join" | "resume" }
>;

export interface Profile {
  name: string;
  color: number;
}

export interface AuraFlowClientOptions {
  transport: RealtimeTransport;
  store: KeyValueStore;
  intent: Intent;
  /** Ajustes iniciales si la TV crea una sala nueva. */
  initialSettings?: SettingsPatch;
  now?: () => number;
}

const CLOSE_REASONS: Record<(typeof CloseCode)[keyof typeof CloseCode], EndReason> = {
  4000: "replaced",
  4001: "kicked",
  4002: "left",
  4003: "room_closed",
  4008: "abuse",
};

type Pending = "create" | "attach" | "join" | "resume" | null;

export class AuraFlowClient {
  /** Tablero de la ronda: lo pintan la TV, la vista previa de quien adivina y el DrawPad. */
  readonly board = new BoardModel();
  private state: AuraFlowClientState;
  private readonly listeners = new Set<() => void>();
  private readonly events = new Emitter<ClientEvent>();
  private readonly unsubscribers: (() => void)[] = [];
  private readonly now: () => number;
  private pending: Pending = null;
  private pendingProfile: Profile | null = null;
  private hasPong = false;
  private feedRound: number | null = null;
  private readonly requestedDrawings = new Set<number>();
  private feedId = 0;
  private running = false;
  private disposed = false;

  /** Construir no tiene efectos: la conexión empieza con `start()`. */
  constructor(private readonly options: AuraFlowClientOptions) {
    this.now = options.now ?? Date.now;
    const { transport, intent } = options;
    this.state = {
      connection: transport.status,
      stage: "connecting",
      code: intent.kind === "player" ? intent.code : null,
      role: null,
      playerId: null,
      view: null,
      error: null,
      ended: null,
      clockOffsetMs: 0,
      feed: [],
      drawings: {},
    };
  }

  // ── Ciclo de vida ────────────────────────────────────────────────────────

  /** Conecta y entra a la sala. Se puede llamar de nuevo después de `stop()`. */
  start(): void {
    if (this.running || this.disposed) return;
    this.running = true;
    const { transport } = this.options;
    this.unsubscribers.push(
      transport.onStatus((status) => this.onStatus(status)),
      transport.onMessage((message) => this.onMessage(message)),
    );
    this.update({ connection: transport.status });
    if (transport.status === "open") this.identify();
    else transport.connect();
  }

  /**
   * Corta la conexión sin terminar la sesión: el token queda guardado y `start()` vuelve a
   * entrar (por ejemplo, React desmonta y remonta en modo estricto).
   */
  stop(): void {
    if (!this.running) return;
    this.running = false;
    for (const unsubscribe of this.unsubscribers.splice(0)) unsubscribe();
    this.options.transport.close();
    this.pending = null;
    if (this.state.stage !== "ended") this.update({ stage: "connecting", connection: "closed" });
  }

  dispose(): void {
    if (this.disposed) return;
    this.stop();
    this.disposed = true;
    this.listeners.clear();
  }

  // ── Lectura (compatible con useSyncExternalStore) ────────────────────────

  getState = (): AuraFlowClientState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  onEvent(listener: (event: ClientEvent) => void): () => void {
    return this.events.on(listener);
  }

  /** Hora del servidor estimada desde el reloj local. */
  serverNow(): number {
    return this.now() + this.state.clockOffsetMs;
  }

  /** Perfil usado la última vez en este dispositivo (para precargar el formulario). */
  savedProfile(): Profile | null {
    const raw = this.options.store.get(storageKeys.profile);
    if (!raw) return null;
    try {
      const data = JSON.parse(raw) as Partial<Profile>;
      if (typeof data.name !== "string" || typeof data.color !== "number") return null;
      return { name: data.name.slice(0, MAX_NAME_LENGTH), color: data.color };
    } catch {
      return null;
    }
  }

  // ── Acciones ─────────────────────────────────────────────────────────────

  /** Celular: entrar a la sala con nombre y color. */
  join(profile: Profile): void {
    if (this.options.intent.kind !== "player" || this.state.stage === "ended") return;
    this.options.store.set(storageKeys.profile, JSON.stringify(profile));
    this.pendingProfile = profile;
    this.update({ stage: "joining", error: null });
    if (this.options.transport.status === "open") this.sendJoin();
  }

  send(message: InRoomMessage): boolean {
    if (this.state.stage !== "in-room") return false;
    if (this.state.error) this.update({ error: null });
    return this.options.transport.send(message);
  }

  startGame(): boolean {
    return this.send({ type: "game.start" });
  }

  updateSettings(settings: SettingsPatch): boolean {
    return this.send({ type: "settings.update", settings });
  }

  kick(playerId: string): boolean {
    return this.send({ type: "player.kick", playerId });
  }

  /** Votar el mejor dibujo de la partida (en resultados). */
  vote(round: number): boolean {
    return this.send({ type: "drawing.vote", round });
  }

  /** Pide el dibujo final de una ronda (una vez); llega en `state.drawings`. */
  requestDrawing(round: number): void {
    if (round in this.state.drawings || this.requestedDrawings.has(round)) return;
    if (this.send({ type: "drawing.get", round })) this.requestedDrawings.add(round);
  }

  updateProfile(profile: Partial<Profile>): boolean {
    const saved = this.savedProfile();
    if (saved)
      this.options.store.set(storageKeys.profile, JSON.stringify({ ...saved, ...profile }));
    return this.send({ type: "profile.update", ...profile });
  }

  /** Celular: salir de la sala para siempre (no se reanuda). */
  leave(): void {
    if (this.options.intent.kind !== "player") return;
    if (this.state.code) this.options.store.remove(storageKeys.player(this.state.code));
    // El servidor confirma cerrando con 4002; si no hay conexión, se cierra acá.
    if (!this.options.transport.send({ type: "leave" })) this.options.transport.close();
    this.end("left");
  }

  // ── Transporte ───────────────────────────────────────────────────────────

  private onStatus(status: TransportStatus): void {
    this.update({ connection: status });
    if (this.state.stage === "ended") return;
    if (status === "open") {
      this.identify();
    } else if (status === "closed") {
      const code = this.options.transport.closeCode;
      const reason = code === null ? undefined : CLOSE_REASONS[code as keyof typeof CLOSE_REASONS];
      this.end(reason ?? "connection_lost");
    }
  }

  /** Al abrir (o reabrir) la conexión, vuelve a presentarse con lo que tenga guardado. */
  private identify(): void {
    this.hasPong = false;
    const { store, transport, intent } = this.options;
    if (intent.kind === "board") {
      const saved = readBoardIdentity(store);
      if (saved) {
        this.pending = "attach";
        transport.send({ type: "board.attach", code: saved.code, token: saved.token });
      } else {
        this.createRoom();
      }
      return;
    }
    const token = store.get(storageKeys.player(intent.code));
    if (token) {
      this.pending = "resume";
      transport.send({ type: "resume", code: intent.code, token });
    } else if (this.pendingProfile) {
      this.sendJoin();
    } else {
      this.update({ stage: "entry" });
    }
  }

  private createRoom(): void {
    this.pending = "create";
    this.options.transport.send({ type: "room.create", settings: this.options.initialSettings });
  }

  private sendJoin(): void {
    const profile = this.pendingProfile;
    if (!profile || this.options.intent.kind !== "player") return;
    this.pending = "join";
    this.options.transport.send({
      type: "join",
      code: this.options.intent.code,
      name: profile.name,
      color: profile.color,
    });
  }

  private onMessage(message: ServerMessage): void {
    if (this.state.stage === "ended") return;
    switch (message.type) {
      case "welcome":
        this.onWelcome(message);
        return;
      case "room.state":
        // Quien dibuja es dueño del tablero: aplica sus trazos sin esperar al servidor.
        this.board.setOwner(message.view.role === "drawer");
        this.update({
          view: message.view,
          feed: this.feedFor(message.view),
          drawings: this.drawingsFor(message.view),
          clockOffsetMs: this.hasPong
            ? this.state.clockOffsetMs
            : message.view.serverNow - this.now(),
        });
        return;
      case "pong": {
        // Se asume ida y vuelta simétrica: el servidor respondió a mitad de camino.
        const received = this.now();
        this.hasPong = true;
        this.update({ clockOffsetMs: Math.round(message.serverNow - (message.t + received) / 2) });
        return;
      }
      case "error":
        this.onError({ code: message.code, message: message.message });
        return;
      case "room.closed":
        this.forget();
        this.end("room_closed");
        return;
      case "kicked":
        this.forget();
        this.events.emit(message);
        this.end("kicked");
        return;
      case "stroke.relay":
        this.board.applyChunk(message.chunk);
        return;
      case "stroke.ended":
        this.board.applyEnd(message.strokeId);
        return;
      case "board.checkpoint":
        this.board.applyCheckpoint(message.reason, message.strokes);
        return;
      case "drawing":
        this.requestedDrawings.delete(message.round);
        this.update({ drawings: { ...this.state.drawings, [message.round]: message.strokes } });
        return;
      default:
        this.pushFeed(message);
        this.events.emit(message);
    }
  }

  private feedFor(view: RoomView): readonly FeedEntry[] {
    const round = view.round?.index ?? null;
    if (round === this.feedRound) return this.state.feed;
    this.feedRound = round;
    return [];
  }

  /** Los dibujos pedidos valen para los resultados de una partida: se descartan al salir. */
  private drawingsFor(view: RoomView): AuraFlowClientState["drawings"] {
    if (view.phase === "RESULTS") return this.state.drawings;
    this.requestedDrawings.clear();
    return Object.keys(this.state.drawings).length === 0 ? this.state.drawings : {};
  }

  private pushFeed(message: GameEventMessage): void {
    const id = ++this.feedId;
    let entry: FeedEntry | null = null;
    switch (message.type) {
      case "guess.feed":
        entry = {
          id,
          kind: "guess",
          playerId: message.playerId,
          text: message.text,
          near: message.near,
        };
        break;
      case "guess.solved":
        entry = { id, kind: "solved", playerId: message.playerId, points: message.points };
        break;
      case "hint.revealed":
        entry = { id, kind: "hint", mask: message.mask };
        break;
      case "word.passed":
        entry = { id, kind: "passed" };
        break;
      case "cheat.reported":
        entry = { id, kind: "cheat", count: message.count, needed: message.needed };
        break;
    }
    if (entry) this.update({ feed: [...this.state.feed, entry].slice(-FEED_LIMIT) });
  }

  private onWelcome(message: Extract<ServerMessage, { type: "welcome" }>): void {
    const { store, transport } = this.options;
    this.pending = null;
    this.pendingProfile = null;
    if (message.role === "board") {
      store.set(storageKeys.board, JSON.stringify({ code: message.code, token: message.token }));
    } else {
      store.set(storageKeys.player(message.code), message.token);
    }
    this.update({
      stage: "in-room",
      code: message.code,
      role: message.role,
      playerId: message.playerId,
      error: null,
    });
    transport.send({ type: "ping", t: this.now() });
  }

  private onError(error: ClientError): void {
    const { store } = this.options;
    const pending = this.pending;
    this.pending = null;

    if (pending === "attach") {
      // La sala de la TV ya no existe o el token no es válido: arranca una nueva.
      store.remove(storageKeys.board);
      this.createRoom();
      return;
    }
    if (pending === "resume") {
      if (error.code === "too_many_attempts") return this.end("blocked");
      if (this.state.code) store.remove(storageKeys.player(this.state.code));
      if (error.code === "room_not_found") return this.end("room_not_found");
      // Token vencido (por ejemplo, la persona salió desde otro dispositivo): volver a entrar.
      if (this.pendingProfile) this.sendJoin();
      else this.update({ stage: "entry" });
      return;
    }
    if (pending === "join") {
      this.pendingProfile = null;
      if (error.code === "room_not_found") return this.end("room_not_found");
      if (error.code === "too_many_attempts") return this.end("blocked");
      this.update({ stage: "entry", error });
      this.events.emit({ type: "error", error });
      return;
    }
    this.update({ error });
    this.events.emit({ type: "error", error });
  }

  private forget(): void {
    const { store, intent } = this.options;
    if (intent.kind === "board") store.remove(storageKeys.board);
    else store.remove(storageKeys.player(intent.code));
  }

  private end(reason: EndReason): void {
    if (this.state.stage === "ended") return;
    if (reason === "kicked" || reason === "room_closed" || reason === "left") this.forget();
    this.update({ stage: "ended", ended: reason });
  }

  private update(patch: Partial<AuraFlowClientState>): void {
    if (this.disposed) return;
    this.state = { ...this.state, ...patch };
    for (const listener of [...this.listeners]) listener();
  }
}

function readBoardIdentity(store: KeyValueStore): { code: string; token: string } | null {
  const raw = store.get(storageKeys.board);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as { code?: unknown; token?: unknown };
    if (typeof data.code === "string" && typeof data.token === "string") {
      return { code: data.code, token: data.token };
    }
  } catch {
    // Dato corrupto: se descarta y se crea una sala nueva.
  }
  store.remove(storageKeys.board);
  return null;
}
