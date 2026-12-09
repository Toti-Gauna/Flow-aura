import {
  parseServerMessage,
  type PartyMember,
  type PartyServerMessage,
  type PlaybackState,
  type ReactionKind,
} from "./protocol";

export type PartyStatus = "connecting" | "open" | "reconnecting" | "closed";

/** Conexión a una Watch Party (por el relay del servicio realtime o local entre pestañas). */
export interface PartyClient {
  readonly status: PartyStatus;
  /** Entra (o abre, si `member.host`) la sala. Al reconectar se vuelve a entrar solo. */
  join(code: string, member: PartyMember): void;
  /** Solo el anfitrión. */
  publish(state: PlaybackState): void;
  react(kind: ReactionKind): void;
  /** Sale (si es el anfitrión, la sala termina) y cierra la conexión. */
  leave(): void;
  onMessage(listener: (message: PartyServerMessage) => void): () => void;
  onStatus(listener: (status: PartyStatus) => void): () => void;
}

class Emitter<T> {
  private readonly listeners = new Set<(value: T) => void>();
  on(listener: (value: T) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  emit(value: T): void {
    for (const listener of [...this.listeners]) listener(value);
  }
}

/* ── Relay (WebSocket) ────────────────────────────────────────────────────────────────── */

export interface RelayClientOptions {
  url: string;
  WebSocketImpl?: typeof WebSocket;
}

/** Por el servicio realtime (`<url>/party`), con reconexión (backoff de hasta 5 s). */
export function createRelayClient({ url, WebSocketImpl }: RelayClientOptions): PartyClient {
  const Impl = WebSocketImpl ?? globalThis.WebSocket;
  const messages = new Emitter<PartyServerMessage>();
  const statuses = new Emitter<PartyStatus>();
  let status: PartyStatus = "connecting";
  let socket: WebSocket | null = null;
  let joined: { code: string; member: PartyMember } | null = null;
  let attempt = 0;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  const setStatus = (next: PartyStatus) => {
    if (next === status) return;
    status = next;
    statuses.emit(next);
  };
  const send = (message: object) => {
    if (socket?.readyState === Impl.OPEN) socket.send(JSON.stringify(message));
  };

  function open() {
    retry = null;
    if (closed) return;
    const ws = new Impl(url);
    socket = ws;
    ws.onopen = () => {
      attempt = 0;
      setStatus("open");
      if (joined) send({ t: "join", ...joined });
    };
    ws.onmessage = (event: MessageEvent) => {
      const message = parseServerMessage(event.data);
      if (message) messages.emit(message);
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      socket = null;
      if (closed) return;
      setStatus("reconnecting");
      const delay = Math.min(5000, 250 * 2 ** attempt);
      attempt += 1;
      retry = setTimeout(open, delay);
    };
  }
  open();

  return {
    get status() {
      return status;
    },
    join(code, member) {
      joined = { code, member };
      send({ t: "join", code, member });
    },
    publish(state) {
      send({ t: "state", state });
    },
    react(kind) {
      send({ t: "react", kind });
    },
    leave() {
      if (closed) return;
      send({ t: "leave" });
      closed = true;
      if (retry) clearTimeout(retry);
      const current = socket;
      socket = null;
      current?.close(1000, "Salió de la Watch Party");
      setStatus("closed");
    },
    onMessage: (listener) => messages.on(listener),
    onStatus: (listener) => statuses.on(listener),
  };
}

/* ── Local (BroadcastChannel) ─────────────────────────────────────────────────────────── */

type LocalMessage =
  | { kind: "hello"; member: PartyMember }
  | { kind: "bye"; id: string }
  | { kind: "state"; state: PlaybackState }
  | { kind: "react"; from: string; reaction: ReactionKind }
  | { kind: "ended" };

export const LOCAL_HELLO_MS = 2000;
/** Un integrante que no saluda en este tiempo se fue. */
export const LOCAL_TIMEOUT_MS = 7000;
/** Si en este tiempo no aparece el anfitrión, la sala no existe. */
export const LOCAL_FIND_MS = 3000;

export interface LocalClientOptions {
  /** Para tests. */
  createChannel?: (name: string) => BroadcastChannel;
  now?: () => number;
}

/**
 * Sin servicio realtime (el sitio estático): las pestañas del mismo navegador se hablan por
 * `BroadcastChannel`. Cada una saluda cada 2 s; la presencia sale de esos saludos y el
 * anfitrión vuelve a mandar el estado cuando alguien llega. Emite los mismos mensajes que el
 * relay, así el resto de la app no distingue.
 */
export function createLocalClient(options: LocalClientOptions = {}): PartyClient {
  const createChannel = options.createChannel ?? ((name: string) => new BroadcastChannel(name));
  const now = options.now ?? Date.now;
  const messages = new Emitter<PartyServerMessage>();
  const statuses = new Emitter<PartyStatus>();
  const peers = new Map<string, { member: PartyMember; seen: number }>();
  let channel: BroadcastChannel | null = null;
  let self: PartyMember | null = null;
  let lastState: PlaybackState | null = null;
  let timers: ReturnType<typeof setInterval>[] = [];
  let finder: ReturnType<typeof setTimeout> | null = null;
  let status: PartyStatus = "open";

  const post = (message: LocalMessage) => channel?.postMessage(message);
  const presence = () =>
    messages.emit({
      t: "presence",
      members: [...peers.values()]
        .map((peer) => peer.member)
        .sort((a, b) => Number(b.host) - Number(a.host)),
    });
  const hostPresent = () => [...peers.values()].some((peer) => peer.member.host);

  function onLocal(message: LocalMessage) {
    if (!self) return;
    switch (message.kind) {
      case "hello": {
        const known = peers.has(message.member.id);
        peers.set(message.member.id, { member: message.member, seen: now() });
        if (!known) {
          presence();
          // Saludo de vuelta: quien llegó ve a todos sin esperar la próxima vuelta.
          post({ kind: "hello", member: self });
          if (self.host && lastState) post({ kind: "state", state: lastState });
          if (message.member.host && finder) {
            clearTimeout(finder);
            finder = null;
          }
        }
        break;
      }
      case "bye":
        if (peers.delete(message.id)) presence();
        break;
      case "state":
        if (!self.host) messages.emit({ t: "state", state: message.state });
        break;
      case "react":
        messages.emit({ t: "react", from: message.from, kind: message.reaction });
        break;
      case "ended":
        if (!self.host) messages.emit({ t: "ended" });
        break;
    }
  }

  function stop() {
    for (const timer of timers) clearInterval(timer);
    timers = [];
    if (finder) clearTimeout(finder);
    finder = null;
    channel?.close();
    channel = null;
  }

  return {
    get status() {
      return status;
    },
    join(code, member) {
      stop();
      self = member;
      peers.clear();
      peers.set(member.id, { member, seen: Number.POSITIVE_INFINITY });
      channel = createChannel(`aura-party:${code}`);
      channel.onmessage = (event: MessageEvent<LocalMessage>) => onLocal(event.data);
      post({ kind: "hello", member });
      presence();
      timers.push(
        setInterval(() => {
          post({ kind: "hello", member });
          const limit = now() - LOCAL_TIMEOUT_MS;
          let changed = false;
          let hostLeft = false;
          for (const [id, peer] of peers) {
            if (peer.seen >= limit) continue;
            peers.delete(id);
            changed = true;
            if (peer.member.host) hostLeft = true;
          }
          if (changed) presence();
          if (hostLeft && !member.host) messages.emit({ t: "ended" });
        }, LOCAL_HELLO_MS),
      );
      if (!member.host) {
        finder = setTimeout(() => {
          finder = null;
          if (!hostPresent()) messages.emit({ t: "error", reason: "not-found" });
        }, LOCAL_FIND_MS);
      }
    },
    publish(state) {
      lastState = state;
      post({ kind: "state", state });
    },
    react(kind) {
      if (!self) return;
      post({ kind: "react", from: self.id, reaction: kind });
      messages.emit({ t: "react", from: self.id, kind });
    },
    leave() {
      if (self) post(self.host ? { kind: "ended" } : { kind: "bye", id: self.id });
      stop();
      self = null;
      status = "closed";
      statuses.emit("closed");
    },
    onMessage: (listener) => messages.on(listener),
    onStatus: (listener) => statuses.on(listener),
  };
}
