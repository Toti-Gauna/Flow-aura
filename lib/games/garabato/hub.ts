import {
  DEFAULT_SETTINGS,
  GARABATO_MAX_PLAYERS,
  GARABATO_MIN_PLAYERS,
  MAX_POINTS_PER_TURN,
  MAX_STROKES,
  parseClientMessage,
  type GarabatoClientMessage,
  type GarabatoError,
  type GarabatoPhase,
  type GarabatoRoomView,
  type GarabatoServerMessage,
  type GarabatoSettings,
  type StrokeMessage,
} from "./protocol";
import {
  CHOOSE_MS,
  drawerPoints,
  guessPoints,
  hintMoments,
  maskWord,
  nextHint,
  REVEAL_MS,
} from "./rules";
import { judgeGuess } from "../aura-flow/guess";
import { isBlockedText } from "../aura-flow/moderation";
import { secureId, secureRoomCode, secureSeed, secureToken, type Seed } from "../aura-flow/random";
import { pickWordOptions, type Word } from "../aura-flow/words";
import { wordsForSettings } from "../aura-flow/words/packs";

export interface GarabatoConnection {
  readonly id: string;
  send(message: GarabatoServerMessage): void;
  close(code?: number, reason?: string): void;
}

export interface GarabatoSession {
  receive(raw: string): void;
  close(): void;
}

type Timer = unknown;

export interface GarabatoHubOptions {
  now?: () => number;
  /** De 0 a 1 (para elegir qué letra se regala). */
  random?: () => number;
  /** Semilla de las palabras (para tests). */
  seed?: Seed;
  setTimer?: (fn: () => void, ms: number) => Timer;
  clearTimer?: (timer: Timer) => void;
  /** Palabras de una partida (para tests). */
  words?: (settings: GarabatoSettings) => readonly Word[];
  maxRooms?: number;
  /** Una sala sin movimiento se cierra a los 30 minutos. */
  roomIdleMs?: number;
  /** Una sala sin nadie conectado se cierra al minuto. */
  emptyMs?: number;
  /** Cuánto se espera a quien se cortó (una recarga, el celular en reposo) antes de seguir sin esa persona. */
  graceMs?: number;
}

/** Sesión reemplazada por otra pestaña o dispositivo con el mismo lugar. */
export const CLOSE_REPLACED = 4001;
/** Intentos por persona cada `GUESS_WINDOW_MS`. */
export const GUESSES_PER_WINDOW = 6;
export const GUESS_WINDOW_MS = 3000;
/** Mensajes de trazo por segundo de quien dibuja. */
export const STROKES_PER_SECOND = 60;

interface Seat {
  id: string;
  token: string;
  name: string;
  color: string;
  score: number;
  connection: GarabatoConnection | null;
  guessed: boolean;
  /** Lo que sumó en el turno en curso. */
  gain: number;
  guessTimes: number[];
  strokeTimes: number[];
}

interface Room {
  code: string;
  seats: Seat[];
  hostId: string;
  settings: GarabatoSettings;
  phase: GarabatoPhase;
  round: number;
  /** Quiénes ya dibujaron en la ronda. */
  drawn: Set<string>;
  drawerId: string | null;
  choices: Word[];
  word: Word | null;
  revealed: Set<number>;
  strokes: StrokeMessage[];
  points: number;
  /** Cuándo termina la fase (reloj del servidor) y cuánto dura. */
  deadline: number;
  total: number;
  timer: Timer | null;
  hintTimers: Timer[];
  usedWords: string[];
  seed: Seed;
  lastActive: number;
  emptySince: number | null;
}

/**
 * Las salas de Garabato (corre en el servicio realtime). Sin persistencia. Autoritativo: la
 * palabra nunca sale del servidor hasta que se adivina o termina el turno, y los puntos, el
 * reloj y los turnos se deciden acá. El dibujo se reenvía tal cual llega (validado y con
 * tope) y se guarda para quien entra tarde o se reconecta.
 */
export class GarabatoHub {
  private readonly rooms = new Map<string, Room>();
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => Timer;
  private readonly clearTimer: (timer: Timer) => void;
  private readonly words: (settings: GarabatoSettings) => readonly Word[];
  private readonly maxRooms: number;
  private readonly roomIdleMs: number;
  private readonly emptyMs: number;
  private readonly graceMs: number;
  private readonly seed: Seed | undefined;

  constructor(options: GarabatoHubOptions = {}) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    this.setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer =
      options.clearTimer ?? ((timer) => clearTimeout(timer as ReturnType<typeof setTimeout>));
    this.words =
      options.words ??
      ((settings) => wordsForSettings({ language: settings.language, kidsMode: settings.kids }));
    this.maxRooms = options.maxRooms ?? 2000;
    this.roomIdleMs = options.roomIdleMs ?? 30 * 60_000;
    this.emptyMs = options.emptyMs ?? 60_000;
    this.graceMs = options.graceMs ?? 12_000;
    this.seed = options.seed;
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  open(connection: GarabatoConnection): GarabatoSession {
    let at: { room: Room; seat: Seat } | null = null;
    const fail = (reason: GarabatoError) => connection.send({ t: "error", reason });

    const enter = (room: Room, seat: Seat) => {
      at = { room, seat };
      room.emptySince = null;
      room.lastActive = this.now();
      connection.send({ t: "welcome", code: room.code, you: seat.id, token: seat.token });
      this.catchUp(room, seat);
      this.broadcast(room);
    };

    return {
      receive: (raw) => {
        const message = parseClientMessage(raw);
        if (!message) return fail("invalid");
        if (message.t === "create" || message.t === "join") {
          if (at) return fail("busy");
          if (isBlockedText(message.name)) return fail("name");
          if (message.t === "create") {
            if (this.rooms.size >= this.maxRooms) this.sweep();
            if (this.rooms.size >= this.maxRooms) return fail("busy");
            const room = this.createRoom(message.language);
            const seat = this.addSeat(room, message.name, message.color, connection);
            room.hostId = seat.id;
            return enter(room, seat);
          }
          const room = this.rooms.get(message.code);
          if (!room) return fail("not-found");
          const known = message.token
            ? room.seats.find((seat) => seat.token === message.token)
            : undefined;
          if (known) {
            // Vuelve a su lugar: la conexión anterior (otra pestaña, un socket colgado) se cierra.
            known.connection?.close(CLOSE_REPLACED, "Sesión abierta en otro lado");
            known.connection = connection;
            known.name = message.name;
            known.color = message.color;
            return enter(room, known);
          }
          if (room.seats.length >= GARABATO_MAX_PLAYERS) return fail("full");
          const seat = this.addSeat(room, message.name, message.color, connection);
          this.chat(room, "joined", seat, "");
          return enter(room, seat);
        }
        if (!at || at.seat.connection !== connection) return;
        at.room.lastActive = this.now();
        this.handle(at.room, at.seat, message, fail);
        if (message.t === "leave") at = null;
      },
      close: () => {
        if (!at || at.seat.connection !== connection) return;
        const { room, seat } = at;
        at = null;
        seat.connection = null;
        if (this.connected(room).length === 0) room.emptySince = this.now();
        this.broadcast(room);
        // Un corte no es irse: si vuelve dentro de la espera, la partida sigue como estaba.
        this.setTimer(() => {
          if (this.rooms.get(room.code) !== room || seat.connection) return;
          if (!room.seats.includes(seat)) return;
          this.afterDeparture(room, seat);
        }, this.graceMs);
      },
    };
  }

  private createRoom(language: GarabatoSettings["language"]): Room {
    let code = secureRoomCode();
    while (this.rooms.has(code)) code = secureRoomCode();
    const room: Room = {
      code,
      seats: [],
      hostId: "",
      settings: { ...DEFAULT_SETTINGS, language },
      phase: "lobby",
      round: 0,
      drawn: new Set(),
      drawerId: null,
      choices: [],
      word: null,
      revealed: new Set(),
      strokes: [],
      points: 0,
      deadline: 0,
      total: 0,
      timer: null,
      hintTimers: [],
      usedWords: [],
      seed: this.seed ?? secureSeed(),
      lastActive: this.now(),
      emptySince: null,
    };
    this.rooms.set(code, room);
    return room;
  }

  private addSeat(room: Room, name: string, color: string, connection: GarabatoConnection): Seat {
    const seat: Seat = {
      id: secureId(),
      token: secureToken(),
      name,
      color,
      score: 0,
      connection,
      guessed: false,
      gain: 0,
      guessTimes: [],
      strokeTimes: [],
    };
    room.seats.push(seat);
    return seat;
  }

  private handle(
    room: Room,
    seat: Seat,
    message: Exclude<GarabatoClientMessage, { t: "create" | "join" }>,
    fail: (reason: GarabatoError) => void,
  ): void {
    const host = seat.id === room.hostId;
    const drawer = seat.id === room.drawerId;
    switch (message.t) {
      case "settings":
        if (!host || room.phase !== "lobby") return;
        room.settings = message.settings;
        return this.broadcast(room);
      case "start":
        if (!host || room.phase !== "lobby") return;
        if (this.connected(room).length < GARABATO_MIN_PLAYERS) return fail("few-players");
        return this.startMatch(room);
      case "again":
        if (!host || room.phase !== "final") return;
        // Quienes se fueron no vuelven a la sala de espera.
        room.seats = room.seats.filter((other) => other.connection);
        for (const other of room.seats) other.score = 0;
        room.phase = "lobby";
        room.round = 0;
        room.drawerId = null;
        room.word = null;
        return this.broadcast(room);
      case "pick": {
        if (!drawer || room.phase !== "choosing") return;
        const word = room.choices[message.index];
        if (word) this.startDrawing(room, word);
        return;
      }
      case "stroke": {
        if (!drawer || room.phase !== "drawing") return;
        const now = this.now();
        seat.strokeTimes = seat.strokeTimes.filter((time) => now - time < 1000);
        if (seat.strokeTimes.length >= STROKES_PER_SECOND) return;
        seat.strokeTimes.push(now);
        const { stroke } = message;
        const count = stroke.points.length / 2;
        if (room.points + count > MAX_POINTS_PER_TURN) return;
        const last = room.strokes[room.strokes.length - 1];
        if (last && last.id === stroke.id) {
          last.points.push(...stroke.points);
        } else {
          if (room.strokes.length >= MAX_STROKES) return;
          room.strokes.push({ ...stroke, points: [...stroke.points] });
        }
        room.points += count;
        return this.relay(room, { t: "stroke", stroke }, seat);
      }
      case "undo": {
        if (!drawer || room.phase !== "drawing") return;
        const removed = room.strokes.pop();
        if (!removed) return;
        room.points -= removed.points.length / 2;
        return this.relay(room, { t: "undo" }, seat);
      }
      case "clear":
        if (!drawer || room.phase !== "drawing") return;
        room.strokes = [];
        room.points = 0;
        return this.relay(room, { t: "clear" }, seat);
      case "guess":
        return this.guess(room, seat, message.text, fail);
      case "leave": {
        const connection = seat.connection;
        seat.connection = null;
        // En la sala de espera (o al final) el lugar se libera; en plena partida queda el puntaje.
        if (room.phase === "lobby" || room.phase === "final") {
          room.seats = room.seats.filter((other) => other !== seat);
        }
        this.chat(room, "left", seat, "");
        this.afterDeparture(room, seat);
        connection?.close(1000, "Salió de la sala");
        return;
      }
    }
  }

  private guess(room: Room, seat: Seat, text: string, fail: (reason: GarabatoError) => void): void {
    const now = this.now();
    seat.guessTimes = seat.guessTimes.filter((time) => now - time < GUESS_WINDOW_MS);
    if (seat.guessTimes.length >= GUESSES_PER_WINDOW) return fail("slow-down");
    seat.guessTimes.push(now);
    if (isBlockedText(text)) return;

    const playing = room.phase === "drawing" && room.word !== null;
    const knows = seat.id === room.drawerId || seat.guessed;
    if (!playing) return this.chat(room, "guess", seat, text);
    if (knows) {
      // Quien ya sabe la palabra habla solo con quienes también la saben: no hay spoilers.
      const message: GarabatoServerMessage = {
        t: "chat",
        kind: "guess",
        from: seat.id,
        name: seat.name,
        text,
      };
      for (const other of room.seats) {
        if (other.id === room.drawerId || other.guessed) other.connection?.send(message);
      }
      return;
    }
    const word = room.word!;
    const verdict = judgeGuess(text, [word.text, ...(word.synonyms ?? [])]);
    if (verdict !== "correct") {
      this.chat(room, "guess", seat, text);
      if (verdict === "near") {
        seat.connection?.send({ t: "chat", kind: "near", from: seat.id, name: seat.name, text });
      }
      return;
    }
    const first = !room.seats.some((other) => other.guessed);
    const points = guessPoints(room.deadline - now, room.total, first);
    seat.guessed = true;
    seat.gain = points;
    seat.score += points;
    seat.connection?.send({ t: "word", text: word.text });
    this.chat(room, "correct", seat, "");
    const waiting = this.guessers(room).filter((other) => !other.guessed);
    if (waiting.length === 0) this.endTurn(room);
    else this.broadcast(room);
  }

  /* ── Partida ────────────────────────────────────────────────────────────────────────── */

  private startMatch(room: Room): void {
    for (const seat of room.seats) seat.score = 0;
    room.round = 1;
    room.drawn = new Set();
    room.usedWords = [];
    this.nextTurn(room);
  }

  private nextTurn(room: Room): void {
    this.stopTimers(room);
    if (this.connected(room).length < GARABATO_MIN_PLAYERS) return this.finish(room);
    let drawer = room.seats.find((seat) => seat.connection && !room.drawn.has(seat.id));
    if (!drawer) {
      if (room.round >= room.settings.rounds) return this.finish(room);
      room.round += 1;
      room.drawn = new Set();
      drawer = room.seats.find((seat) => seat.connection);
      if (!drawer) return this.finish(room);
    }
    room.drawn.add(drawer.id);
    room.drawerId = drawer.id;
    room.word = null;
    room.revealed = new Set();
    room.strokes = [];
    room.points = 0;
    for (const seat of room.seats) {
      seat.guessed = false;
      seat.gain = 0;
    }
    const [choices, seed] = pickWordOptions(
      this.words(room.settings),
      room.usedWords,
      [1, 2, 3],
      room.seed,
    );
    room.seed = seed;
    room.choices = choices;
    room.phase = "choosing";
    this.setPhaseTimer(room, CHOOSE_MS, () => {
      const word = room.choices[0];
      if (word) this.startDrawing(room, word);
      else this.finish(room);
    });
    this.relay(room, { t: "clear" });
    drawer.connection?.send({ t: "choices", words: choices.map((word) => word.text) });
    this.broadcast(room);
  }

  private startDrawing(room: Room, word: Word): void {
    this.stopTimers(room);
    room.word = word;
    room.usedWords.push(word.id);
    room.choices = [];
    room.phase = "drawing";
    const total = room.settings.drawTime * 1000;
    this.setPhaseTimer(room, total, () => this.endTurn(room));
    room.hintTimers = hintMoments(word.text, total).map((at) =>
      this.setTimer(() => {
        if (room.phase !== "drawing" || room.word !== word) return;
        const index = nextHint(word.text, room.revealed, this.random);
        if (index === null) return;
        room.revealed.add(index);
        this.broadcast(room);
      }, at),
    );
    this.seat(room, room.drawerId)?.connection?.send({ t: "word", text: word.text });
    this.broadcast(room);
  }

  private endTurn(room: Room): void {
    if (room.phase !== "drawing" && room.phase !== "choosing") return;
    this.stopTimers(room);
    const drawer = this.seat(room, room.drawerId);
    if (drawer && room.word) {
      const guessers = room.seats.filter(
        (seat) => seat !== drawer && (seat.connection || seat.guessed),
      );
      const points = drawerPoints(guessers.filter((seat) => seat.guessed).length, guessers.length);
      drawer.gain = points;
      drawer.score += points;
    }
    room.phase = "reveal";
    this.setPhaseTimer(room, REVEAL_MS, () => this.nextTurn(room));
    this.broadcast(room);
  }

  private finish(room: Room): void {
    this.stopTimers(room);
    room.phase = "final";
    room.drawerId = null;
    room.word = null;
    room.choices = [];
    room.deadline = 0;
    room.total = 0;
    for (const seat of room.seats) {
      seat.guessed = false;
      seat.gain = 0;
    }
    this.broadcast(room);
  }

  /** Alguien salió o se le cortó: el anfitrión y el turno siguen con quienes quedan. */
  private afterDeparture(room: Room, seat: Seat): void {
    const connected = this.connected(room);
    if (connected.length === 0) {
      if (room.seats.length === 0) return this.remove(room);
      room.emptySince = this.now();
      this.stopTimers(room);
      // Nadie mira: la partida no sigue sola.
      if (room.phase !== "lobby" && room.phase !== "final") this.finish(room);
      return;
    }
    if (seat.id === room.hostId) room.hostId = connected[0]!.id;
    const playing =
      room.phase === "choosing" || room.phase === "drawing" || room.phase === "reveal";
    if (playing && connected.length < GARABATO_MIN_PLAYERS) return this.finish(room);
    if (seat.id === room.drawerId && (room.phase === "choosing" || room.phase === "drawing")) {
      return this.endTurn(room);
    }
    if (room.phase === "drawing" && this.guessers(room).every((other) => other.guessed)) {
      return this.endTurn(room);
    }
    this.broadcast(room);
  }

  /* ── Envío ──────────────────────────────────────────────────────────────────────────── */

  private view(room: Room): GarabatoRoomView {
    const revealing = room.phase === "reveal";
    return {
      code: room.code,
      phase: room.phase,
      players: room.seats.map((seat) => ({
        id: seat.id,
        name: seat.name,
        color: seat.color,
        score: seat.score,
        host: seat.id === room.hostId,
        connected: seat.connection !== null,
        guessed: seat.guessed,
      })),
      settings: room.settings,
      round: room.round,
      drawerId: room.drawerId,
      left: room.deadline > 0 ? Math.max(0, room.deadline - this.now()) : 0,
      mask:
        room.word && room.phase === "drawing"
          ? maskWord(room.word.text, room.revealed)
          : revealing && room.word
            ? [...room.word.text]
            : [],
      word: revealing && room.word ? room.word.text : null,
      gains: revealing
        ? room.seats
            .filter((seat) => seat.gain > 0)
            .map((seat) => ({ id: seat.id, points: seat.gain }))
        : [],
    };
  }

  private broadcast(room: Room): void {
    const message: GarabatoServerMessage = { t: "room", room: this.view(room) };
    for (const seat of room.seats) seat.connection?.send(message);
  }

  private relay(room: Room, message: GarabatoServerMessage, except?: Seat): void {
    for (const seat of room.seats) if (seat !== except) seat.connection?.send(message);
  }

  private chat(
    room: Room,
    kind: "guess" | "correct" | "joined" | "left",
    seat: Seat,
    text: string,
  ): void {
    this.relay(room, { t: "chat", kind, from: seat.id, name: seat.name, text });
  }

  /** Lo que necesita quien entra o vuelve en medio de un turno. */
  private catchUp(room: Room, seat: Seat): void {
    const connection = seat.connection;
    if (!connection) return;
    if (room.phase === "drawing" || room.phase === "reveal") {
      connection.send({ t: "board", strokes: room.strokes });
    }
    if (room.phase === "drawing" && room.word && (seat.id === room.drawerId || seat.guessed)) {
      connection.send({ t: "word", text: room.word.text });
    }
    if (room.phase === "choosing" && seat.id === room.drawerId) {
      connection.send({ t: "choices", words: room.choices.map((word) => word.text) });
    }
  }

  /* ── Utilidades ─────────────────────────────────────────────────────────────────────── */

  private seat(room: Room, id: string | null): Seat | undefined {
    return id ? room.seats.find((seat) => seat.id === id) : undefined;
  }

  private connected(room: Room): Seat[] {
    return room.seats.filter((seat) => seat.connection);
  }

  /** Quienes pueden adivinar en este turno (conectados, menos quien dibuja). */
  private guessers(room: Room): Seat[] {
    return room.seats.filter((seat) => seat.connection && seat.id !== room.drawerId);
  }

  private setPhaseTimer(room: Room, ms: number, fn: () => void): void {
    room.total = ms;
    room.deadline = this.now() + ms;
    room.timer = this.setTimer(() => {
      room.timer = null;
      if (this.rooms.get(room.code) === room) fn();
    }, ms);
  }

  private stopTimers(room: Room): void {
    if (room.timer !== null) this.clearTimer(room.timer);
    room.timer = null;
    for (const timer of room.hintTimers) this.clearTimer(timer);
    room.hintTimers = [];
    room.deadline = 0;
    room.total = 0;
  }

  private remove(room: Room): void {
    this.stopTimers(room);
    this.rooms.delete(room.code);
  }

  /** Cierra las salas vacías hace rato y las que no tuvieron movimiento. */
  sweep(): void {
    const now = this.now();
    for (const room of [...this.rooms.values()]) {
      const empty = room.emptySince !== null && now - room.emptySince >= this.emptyMs;
      const idle = now - room.lastActive >= this.roomIdleMs;
      if (!empty && !idle) continue;
      for (const seat of room.seats) seat.connection?.close(1000, "Sala cerrada");
      this.remove(room);
    }
  }

  shutdown(): void {
    for (const room of [...this.rooms.values()]) {
      for (const seat of room.seats) seat.connection?.close(1001, "servicio reiniciando");
      this.remove(room);
    }
  }
}
