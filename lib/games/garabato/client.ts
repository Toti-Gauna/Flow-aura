import {
  parseServerMessage,
  type GarabatoClientMessage,
  type GarabatoError,
  type GarabatoLanguage,
  type GarabatoRoomView,
  type GarabatoServerMessage,
  type StrokeMessage,
} from "./protocol";

export type GarabatoStatus = "connecting" | "open" | "reconnecting" | "closed";

export interface ChatLine {
  key: number;
  kind: "guess" | "near" | "correct" | "joined" | "left";
  from: string;
  name: string;
  text: string;
}

export interface GarabatoSnapshot {
  status: GarabatoStatus;
  room: GarabatoRoomView | null;
  you: string | null;
  /** Solo para quien dibuja, mientras elige. */
  choices: readonly string[];
  /** La palabra, si la sé (dibujo o ya adiviné). */
  word: string | null;
  chat: readonly ChatLine[];
  error: GarabatoError | null;
  /** Reloj local (`Date.now()`) de cuándo termina la fase; 0 si no tiene reloj. */
  endsAt: number;
}

/** Cambios de la pizarra, para dibujar sin volver a pintar todo. */
export type BoardEvent =
  /** Puntos nuevos de un trazo; `from` es el punto anterior del mismo trazo, si lo había. */
  | { kind: "segment"; stroke: StrokeMessage; from: readonly [number, number] | null }
  /** Hay que repintar desde `strokes()` (deshacer, limpiar, llegar tarde). */
  | { kind: "reset" };

export interface GarabatoStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface GarabatoClient {
  getSnapshot(): GarabatoSnapshot;
  subscribe(listener: () => void): () => void;
  /** El dibujo del turno, trazo por trazo. */
  strokes(): readonly StrokeMessage[];
  onBoard(listener: (event: BoardEvent) => void): () => void;
  create(name: string, color: string, language: GarabatoLanguage): void;
  join(code: string, name: string, color: string): void;
  /** Vuelve a la sala en la que estaba esta pestaña antes de recargar (si había una). */
  resume(): boolean;
  send(message: Exclude<GarabatoClientMessage, { t: "create" | "join" | "stroke" }>): void;
  /** Un tramo de trazo de quien dibuja: se pinta acá al instante y viaja al resto. */
  stroke(stroke: StrokeMessage): void;
  leave(): void;
  dispose(): void;
}

export interface GarabatoClientOptions {
  url: string;
  storage?: GarabatoStorage | null;
  WebSocketImpl?: typeof WebSocket;
  now?: () => number;
}

const tokenKey = (code: string) => `flow-aura:garabato:${code}`;
/** La sala de esta pestaña, para volver sola al recargar. */
const SESSION_KEY = "flow-aura:garabato:session";
const CHAT_LIMIT = 60;

type Intent =
  | { kind: "create"; name: string; color: string; language: GarabatoLanguage }
  | { kind: "join"; code: string; name: string; color: string }
  | null;

const EMPTY: GarabatoSnapshot = {
  status: "connecting",
  room: null,
  you: null,
  choices: [],
  word: null,
  chat: [],
  error: null,
  endsAt: 0,
};

/**
 * Cliente de Garabato: socket con reconexión que vuelve solo a su lugar (con el token), una
 * foto para `useSyncExternalStore` y la pizarra aparte, por eventos, para pintar de a tramos.
 */
export function createGarabatoClient(options: GarabatoClientOptions): GarabatoClient {
  const Impl = options.WebSocketImpl ?? WebSocket;
  const storage = options.storage ?? null;
  const now = options.now ?? Date.now;
  const listeners = new Set<() => void>();
  const boardListeners = new Set<(event: BoardEvent) => void>();
  let snapshot = EMPTY;
  let board: StrokeMessage[] = [];
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let closed = false;
  let intent: Intent = null;
  let chatKey = 0;

  const set = (patch: Partial<GarabatoSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) listener();
  };
  const emit = (event: BoardEvent) => {
    for (const listener of boardListeners) listener(event);
  };
  const read = (key: string) => {
    try {
      return storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  const write = (key: string, value: string | null) => {
    try {
      if (value === null) storage?.removeItem(key);
      else storage?.setItem(key, value);
    } catch {
      // Sin almacenamiento se juega igual; solo no se recupera el lugar al recargar.
    }
  };
  const send = (message: GarabatoClientMessage) => {
    if (socket?.readyState === Impl.OPEN) socket.send(JSON.stringify(message));
  };

  function addStroke(stroke: StrokeMessage) {
    const last = board[board.length - 1];
    if (last && last.id === stroke.id) {
      const from = [last.points.at(-2) ?? 0, last.points.at(-1) ?? 0] as const;
      last.points.push(...stroke.points);
      emit({ kind: "segment", stroke, from });
    } else {
      board.push({ ...stroke, points: [...stroke.points] });
      emit({ kind: "segment", stroke, from: null });
    }
  }

  function resetBoard(strokes: StrokeMessage[]) {
    board = strokes;
    emit({ kind: "reset" });
  }

  function present() {
    if (!intent) return;
    if (intent.kind === "create") {
      send({ t: "create", name: intent.name, color: intent.color, language: intent.language });
    } else {
      const token = read(tokenKey(intent.code)) ?? undefined;
      send({ t: "join", code: intent.code, name: intent.name, color: intent.color, token });
    }
  }

  function receive(message: GarabatoServerMessage) {
    switch (message.t) {
      case "welcome":
        write(tokenKey(message.code), message.token);
        if (intent) {
          write(
            SESSION_KEY,
            JSON.stringify({ code: message.code, name: intent.name, color: intent.color }),
          );
        }
        // Desde acá, una reconexión es volver a esta sala (no crear otra).
        if (intent)
          intent = { kind: "join", code: message.code, name: intent.name, color: intent.color };
        set({ you: message.you, error: null });
        break;
      case "room": {
        const { room } = message;
        const previous = snapshot.room;
        const patch: Partial<GarabatoSnapshot> = {
          room,
          endsAt: room.left > 0 ? now() + room.left : 0,
        };
        if (room.phase !== "choosing") patch.choices = [];
        if (room.phase === "lobby" || room.phase === "choosing" || room.phase === "final") {
          patch.word = null;
        }
        if (room.phase === "reveal") patch.word = room.word;
        if (room.phase === "lobby" && previous?.phase !== "lobby") resetBoard([]);
        set(patch);
        break;
      }
      case "choices":
        set({ choices: message.words });
        break;
      case "word":
        set({ word: message.text });
        break;
      case "stroke":
        addStroke(message.stroke);
        break;
      case "undo":
        resetBoard(board.slice(0, -1));
        break;
      case "clear":
        resetBoard([]);
        break;
      case "board":
        resetBoard(message.strokes.map((stroke) => ({ ...stroke, points: [...stroke.points] })));
        break;
      case "chat":
        chatKey += 1;
        set({ chat: [...snapshot.chat, { key: chatKey, ...message }].slice(-CHAT_LIMIT) });
        break;
      case "error":
        // No existe, está llena, el nombre no va: no insistir en cada reconexión.
        if (!snapshot.you && message.reason !== "slow-down") {
          intent = null;
          write(SESSION_KEY, null);
        }
        set({ error: message.reason });
        break;
    }
  }

  function open() {
    retry = null;
    if (closed) return;
    const ws = new Impl(options.url);
    socket = ws;
    ws.onopen = () => {
      attempt = 0;
      set({ status: "open" });
      present();
    };
    ws.onmessage = (event: MessageEvent) => {
      const message = parseServerMessage(event.data);
      if (message) receive(message);
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      socket = null;
      if (closed) return;
      set({ status: "reconnecting" });
      const delay = Math.min(5000, 250 * 2 ** attempt);
      attempt += 1;
      retry = setTimeout(open, delay);
    };
  }
  open();

  const shut = () => {
    closed = true;
    if (retry) clearTimeout(retry);
    const current = socket;
    socket = null;
    current?.close(1000);
    set({ status: "closed" });
  };

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    strokes: () => board,
    onBoard(listener) {
      boardListeners.add(listener);
      return () => boardListeners.delete(listener);
    },
    create(name, color, language) {
      intent = { kind: "create", name, color, language };
      set({ error: null });
      present();
    },
    join(code, name, color) {
      intent = { kind: "join", code: code.trim().toUpperCase(), name, color };
      set({ error: null });
      present();
    },
    resume() {
      try {
        const stored = JSON.parse(read(SESSION_KEY) ?? "null") as {
          code?: unknown;
          name?: unknown;
          color?: unknown;
        } | null;
        if (
          !stored ||
          typeof stored.code !== "string" ||
          typeof stored.name !== "string" ||
          typeof stored.color !== "string"
        ) {
          return false;
        }
        intent = { kind: "join", code: stored.code, name: stored.name, color: stored.color };
        present();
        return true;
      } catch {
        return false;
      }
    },
    send(message) {
      if (message.t === "undo") resetBoard(board.slice(0, -1));
      if (message.t === "clear") resetBoard([]);
      send(message);
    },
    stroke(stroke) {
      addStroke(stroke);
      send({ t: "stroke", stroke });
    },
    leave() {
      if (closed) return;
      send({ t: "leave" });
      if (snapshot.room) write(tokenKey(snapshot.room.code), null);
      write(SESSION_KEY, null);
      intent = null;
      shut();
      resetBoard([]);
      set({ room: null, you: null, choices: [], word: null, chat: [], endsAt: 0 });
    },
    dispose() {
      if (!closed) shut();
    },
  };
}
