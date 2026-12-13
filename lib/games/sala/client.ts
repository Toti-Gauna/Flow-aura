import {
  parseServerMessage,
  type SalaClientMessage,
  type SalaError,
  type SalaRoom,
  type SalaServerMessage,
} from "./protocol";

export type SalaStatus = "connecting" | "open" | "reconnecting" | "closed";

/** Lo que guarda el cliente para volver a su lugar tras recargar o un corte. */
export interface SalaStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SalaSnapshot {
  status: SalaStatus;
  room: SalaRoom | null;
  /** Mi id en la sala (`"host"` para la pantalla). */
  you: string | null;
  /** Último estado público del juego. */
  shared: unknown;
  /** Último estado privado (solo celulares). */
  mine: unknown;
  error: SalaError | null;
  /** La sala terminó. */
  ended: boolean;
}

export interface SalaClient {
  getSnapshot(): SalaSnapshot;
  subscribe(listener: () => void): () => void;
  /** La pantalla: abre (o recupera) la sala para un juego. */
  host(game: string): void;
  /** Un celular: entra con el código. */
  join(code: string, name: string): void;
  /** Celular → pantalla. */
  input(data: unknown): void;
  /** Pantalla → todos, o a un jugador (`to`). */
  state(data: unknown, to?: string): void;
  kick(id: string): void;
  /** Entradas de los celulares (solo la pantalla). */
  onInput(listener: (from: string, data: unknown) => void): () => void;
  /** Se va: un celular deja su lugar; la pantalla, con `end`, cierra la sala. */
  leave(options?: { end?: boolean }): void;
  /** Corta sin dejar el lugar (al desmontar la página). */
  dispose(): void;
}

export interface SalaClientOptions {
  url: string;
  storage?: SalaStorage | null;
  WebSocketImpl?: typeof WebSocket;
}

const HOST_KEY = "flow-aura:sala:host";
const playerKey = (code: string) => `flow-aura:sala:player:${code}`;

type Intent = { kind: "host"; game: string } | { kind: "join"; code: string; name: string } | null;

const EMPTY: SalaSnapshot = {
  status: "connecting",
  room: null,
  you: null,
  shared: undefined,
  mine: undefined,
  error: null,
  ended: false,
};

/**
 * Cliente de una sala: socket con reconexión (backoff hasta 5 s) que vuelve a presentarse
 * solo, con el token guardado, y expone una foto (`getSnapshot`) lista para
 * `useSyncExternalStore`.
 */
export function createSalaClient(options: SalaClientOptions): SalaClient {
  const Impl = options.WebSocketImpl ?? WebSocket;
  const storage = options.storage ?? null;
  const listeners = new Set<() => void>();
  const inputs = new Set<(from: string, data: unknown) => void>();
  let snapshot: SalaSnapshot = EMPTY;
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let closed = false;
  let intent: Intent = null;

  const set = (patch: Partial<SalaSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) listener();
  };
  const read = (key: string): string | null => {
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
      // Sin almacenamiento (modo privado): se juega igual, sin recuperar el lugar.
    }
  };
  const send = (message: SalaClientMessage) => {
    if (socket?.readyState === Impl.OPEN) socket.send(JSON.stringify(message));
  };

  function present() {
    if (!intent) return;
    if (intent.kind === "host") {
      let resume: { code: string; token: string } | undefined;
      try {
        const stored = JSON.parse(read(HOST_KEY) ?? "null") as unknown;
        if (
          stored &&
          typeof stored === "object" &&
          typeof (stored as { code?: unknown }).code === "string" &&
          typeof (stored as { token?: unknown }).token === "string"
        ) {
          resume = stored as { code: string; token: string };
        }
      } catch {
        resume = undefined;
      }
      send({ t: "host", game: intent.game, resume });
    } else {
      const token = read(playerKey(intent.code)) ?? undefined;
      send({ t: "join", code: intent.code, name: intent.name, token });
    }
  }

  function receive(message: SalaServerMessage) {
    switch (message.t) {
      case "welcome":
        if (message.you.host) {
          write(HOST_KEY, JSON.stringify({ code: message.code, token: message.you.token }));
        } else {
          write(playerKey(message.code), message.you.token);
        }
        set({ you: message.you.id, error: null, ended: false });
        break;
      case "room":
        set({ room: message.room });
        break;
      case "state":
        set(message.scope === "all" ? { shared: message.data } : { mine: message.data });
        break;
      case "input":
        for (const listener of inputs) listener(message.from, message.data);
        break;
      case "error":
        // Un error al entrar (no existe, llena) deja de insistir en cada reconexión.
        if (message.reason !== "slow-down" && message.reason !== "invalid") intent = null;
        set({ error: message.reason });
        break;
      case "ended":
        if (intent?.kind === "join") write(playerKey(intent.code), null);
        else if (intent?.kind === "host") write(HOST_KEY, null);
        intent = null;
        set({ ended: true, room: null, you: null, shared: undefined, mine: undefined });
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
    host(game) {
      intent = { kind: "host", game };
      set({ error: null, ended: false });
      present();
    },
    join(code, name) {
      intent = { kind: "join", code: code.trim().toUpperCase(), name };
      set({ error: null, ended: false });
      present();
    },
    input: (data) => send({ t: "input", data }),
    state: (data, to) => send({ t: "state", data, to }),
    kick: (id) => send({ t: "kick", id }),
    onInput(listener) {
      inputs.add(listener);
      return () => inputs.delete(listener);
    },
    leave({ end = false } = {}) {
      if (closed) return;
      if (intent?.kind === "join") {
        send({ t: "leave" });
        write(playerKey(intent.code), null);
      } else if (intent?.kind === "host" && end) {
        send({ t: "end" });
        write(HOST_KEY, null);
      }
      intent = null;
      shut();
    },
    dispose() {
      if (!closed) shut();
    },
  };
}
