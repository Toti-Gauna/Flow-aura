import { describe, expect, it } from "vitest";

import type { Word } from "@/lib/games/aura-flow/words";
import { GarabatoHub } from "@/lib/games/garabato/hub";
import type { GarabatoServerMessage } from "@/lib/games/garabato/protocol";
import {
  CHOOSE_MS,
  guessPoints,
  hintMoments,
  maskWord,
  REVEAL_MS,
} from "@/lib/games/garabato/rules";

/** Reloj y timers a mano: el test decide cuándo pasa el tiempo. */
function clock() {
  let now = 0;
  let next = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    now: () => now,
    setTimer: (fn: () => void, ms: number) => {
      const id = next++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimer: (id: unknown) => void timers.delete(id as number),
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...timers.entries()]
          .filter(([, timer]) => timer.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = end;
    },
  };
}

const WORDS: Word[] = ["gato", "perro", "casa", "barco", "luna", "flor", "tren", "pez"].map(
  (text, index) => ({ id: `w${index}`, text, difficulty: ((index % 3) + 1) as 1 | 2 | 3 }),
) as unknown as Word[];

class Peer {
  readonly sent: GarabatoServerMessage[] = [];
  private readonly session;

  constructor(hub: GarabatoHub, id: string) {
    this.session = hub.open({ id, send: (message) => this.sent.push(message), close: () => {} });
  }

  send(message: object) {
    this.session.receive(JSON.stringify(message));
  }

  drop() {
    this.session.close();
  }

  last<T extends GarabatoServerMessage["t"]>(type: T) {
    const found = [...this.sent].reverse().find((message) => message.t === type);
    return found as Extract<GarabatoServerMessage, { t: T }> | undefined;
  }

  get room() {
    return this.last("room")!.room;
  }

  get me() {
    return this.last("welcome")!.you;
  }
}

function setup(names = ["Ana", "Beto", "Caro"]) {
  const time = clock();
  const hub = new GarabatoHub({ ...time, random: () => 0, seed: 7, words: () => WORDS });
  const peers = names.map((_, index) => new Peer(hub, `c${index}`));
  const [host, ...rest] = peers as [Peer, ...Peer[]];
  host.send({ t: "create", name: names[0], color: "#00ddb3", language: "es-AR" });
  const code = host.last("welcome")!.code;
  rest.forEach((peer, index) =>
    peer.send({ t: "join", code, name: names[index + 1], color: "#ff5c8a" }),
  );
  return { hub, time, peers, host, code };
}

/** Empieza la partida y deja al primero dibujando; devuelve la palabra. */
function startDrawing(host: Peer): string {
  host.send({ t: "start" });
  const word = host.last("choices")!.words[0]!;
  host.send({ t: "pick", index: 0 });
  return word;
}

describe("reglas de Garabato", () => {
  it("adivinar antes vale más, y ser la primera persona suma un extra", () => {
    expect(guessPoints(60_000, 60_000, false)).toBe(500);
    expect(guessPoints(0, 60_000, false)).toBe(100);
    expect(guessPoints(30_000, 60_000, true)).toBe(guessPoints(30_000, 60_000, false) + 50);
  });

  it("la máscara oculta las letras, deja los espacios y muestra las pistas", () => {
    expect(maskWord("sol y mar", new Set())).toEqual([
      null,
      null,
      null,
      " ",
      null,
      " ",
      null,
      null,
      null,
    ]);
    expect(maskWord("gato", new Set([1]))).toEqual([null, "a", null, null]);
  });

  it("las pistas nunca regalan la palabra entera", () => {
    expect(hintMoments("sol", 60_000).length).toBeLessThan(3);
    expect(hintMoments("murciélago", 60_000).every((at) => at > 0 && at < 60_000)).toBe(true);
  });
});

describe("GarabatoHub", () => {
  it("arma la sala: quien la crea es anfitrión y hacen falta dos para empezar", () => {
    const time = clock();
    const hub = new GarabatoHub({ ...time, words: () => WORDS });
    const solo = new Peer(hub, "a");
    solo.send({ t: "create", name: "Ana", color: "#00ddb3", language: "es-AR" });
    expect(solo.room).toMatchObject({ phase: "lobby" });
    expect(solo.room.players[0]).toMatchObject({ name: "Ana", host: true });
    solo.send({ t: "start" });
    expect(solo.last("error")?.reason).toBe("few-players");
  });

  it("solo quien dibuja ve las opciones y la palabra; el resto ve la máscara", () => {
    const { host, peers } = setup();
    const word = startDrawing(host);
    const guesser = peers[1]!;
    expect(guesser.last("choices")).toBeUndefined();
    expect(guesser.last("word")).toBeUndefined();
    expect(host.last("word")?.text).toBe(word);
    expect(guesser.room.phase).toBe("drawing");
    expect(guesser.room.drawerId).toBe(host.me);
    expect(guesser.room.mask).toHaveLength(word.length);
    expect(guesser.room.mask.every((cell) => cell === null)).toBe(true);
    expect(guesser.room.word).toBeNull();
  });

  it("los trazos de quien dibuja llegan a los demás; los de otro, no", () => {
    const { host, peers } = setup();
    startDrawing(host);
    const stroke = { id: 1, color: 0, size: 1, points: [10, 10, 200, 200] };
    host.send({ t: "stroke", stroke });
    expect(peers[1]!.last("stroke")?.stroke).toEqual(stroke);
    peers[1]!.send({ t: "stroke", stroke: { ...stroke, id: 2 } });
    expect(peers[2]!.sent.filter((message) => message.t === "stroke")).toHaveLength(1);
  });

  it("un acierto suma puntos sin mostrar la palabra en el chat", () => {
    const { host, peers, time } = setup();
    const word = startDrawing(host);
    const [, beto, caro] = peers as [Peer, Peer, Peer];
    time.advance(5_000);
    beto.send({ t: "guess", text: "zapallo" });
    expect(caro.last("chat")).toMatchObject({ kind: "guess", text: "zapallo" });

    beto.send({ t: "guess", text: word.toUpperCase() });
    expect(caro.last("chat")).toMatchObject({ kind: "correct", from: beto.me });
    expect(JSON.stringify(caro.sent)).not.toContain(`"text":"${word.toUpperCase()}"`);
    expect(beto.last("word")?.text).toBe(word);
    const scored = caro.room.players.find((player) => player.id === beto.me)!;
    expect(scored.guessed).toBe(true);
    expect(scored.score).toBeGreaterThan(100);
  });

  it("cuando todos adivinan termina el turno, se revela la palabra y dibuja el siguiente", () => {
    const { host, peers, time } = setup();
    const word = startDrawing(host);
    const [, beto, caro] = peers as [Peer, Peer, Peer];
    beto.send({ t: "guess", text: word });
    caro.send({ t: "guess", text: word });
    expect(caro.room.phase).toBe("reveal");
    expect(caro.room.word).toBe(word);
    expect(caro.room.gains.find((gain) => gain.id === host.me)?.points).toBeGreaterThan(0);

    time.advance(REVEAL_MS);
    expect(caro.room.phase).toBe("choosing");
    expect(caro.room.drawerId).toBe(beto.me);
    expect(beto.last("choices")?.words).toHaveLength(3);
  });

  it("si nadie elige, se toma la primera palabra; si se acaba el tiempo, se revela", () => {
    const { host, peers, time } = setup();
    host.send({ t: "start" });
    const first = host.last("choices")!.words[0]!;
    time.advance(CHOOSE_MS);
    expect(host.last("word")?.text).toBe(first);
    time.advance(peers[1]!.room.settings.drawTime * 1000);
    expect(peers[1]!.room.phase).toBe("reveal");
    expect(peers[1]!.room.word).toBe(first);
  });

  it("con el paso del tiempo aparecen letras de pista", () => {
    const { host, peers, time } = setup();
    startDrawing(host);
    time.advance(peers[1]!.room.settings.drawTime * 1000 - 1000);
    expect(peers[1]!.room.mask.some((cell) => cell !== null)).toBe(true);
    expect(peers[1]!.room.mask.some((cell) => cell === null)).toBe(true);
  });

  it("la partida termina después de la última ronda, con todos habiendo dibujado", () => {
    const { host, peers, time } = setup(["Ana", "Beto"]);
    host.send({ t: "settings", settings: { ...host.room.settings, rounds: 2 } });
    host.send({ t: "start" });
    let turns = 0;
    while (host.room.phase !== "final" && turns < 10) {
      time.advance(CHOOSE_MS);
      time.advance(host.room.settings.drawTime * 1000);
      time.advance(REVEAL_MS);
      turns += 1;
    }
    expect(turns).toBe(4);
    expect(peers[1]!.room.phase).toBe("final");
  });

  it("quien vuelve con su token recupera el lugar, el dibujo y su puntaje", () => {
    const { hub, host, peers, code } = setup();
    const word = startDrawing(host);
    const beto = peers[1]!;
    beto.send({ t: "guess", text: word });
    host.send({ t: "stroke", stroke: { id: 1, color: 0, size: 1, points: [1, 1, 2, 2] } });
    const token = beto.last("welcome")!.token;
    const score = beto.room.players.find((player) => player.id === beto.me)!.score;
    beto.drop();

    const back = new Peer(hub, "nuevo");
    back.send({ t: "join", code, name: "Beto", color: "#ff5c8a", token });
    expect(back.me).toBe(beto.me);
    expect(back.last("board")?.strokes).toHaveLength(1);
    expect(back.last("word")?.text).toBe(word);
    expect(back.room.players.find((player) => player.id === back.me)?.score).toBe(score);
  });

  it("si se va quien dibuja, el turno termina; si queda una sola persona, la partida también", () => {
    const { host, peers, time } = setup();
    startDrawing(host);
    host.drop();
    // Un corte no es irse: hay unos segundos para volver.
    expect(peers[1]!.room.phase).toBe("drawing");
    expect(peers[1]!.room.players.find((player) => player.id === host.me)?.connected).toBe(false);
    time.advance(12_000);
    expect(peers[1]!.room.phase).toBe("reveal");
    expect(peers[1]!.room.players.find((player) => player.host)?.id).toBe(peers[1]!.me);
    peers[2]!.drop();
    time.advance(12_000);
    expect(peers[1]!.room.phase).toBe("final");
  });

  it("una recarga en una partida de dos no la termina", () => {
    const { hub, host, peers, code, time } = setup(["Ana", "Beto"]);
    startDrawing(host);
    const beto = peers[1]!;
    const token = beto.last("welcome")!.token;
    beto.drop();
    time.advance(3_000);
    const back = new Peer(hub, "nuevo");
    back.send({ t: "join", code, name: "Beto", color: "#ff5c8a", token });
    time.advance(20_000);
    expect(host.room.phase).toBe("drawing");
    expect(back.room.players.every((player) => player.connected)).toBe(true);
  });

  it("frena a quien manda intentos sin parar", () => {
    const { host, peers } = setup();
    startDrawing(host);
    for (let i = 0; i < 10; i++) peers[1]!.send({ t: "guess", text: `intento ${i}` });
    expect(peers[1]!.last("error")?.reason).toBe("slow-down");
  });
});
