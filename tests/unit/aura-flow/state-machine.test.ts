import { describe, expect, it } from "vitest";

import { DEFAULT_TIMINGS, MAX_PLAYERS } from "@/lib/games/aura-flow/constants";
import { RoomViewSchema } from "@/lib/games/aura-flow/protocol";
import { nextRandom } from "@/lib/games/aura-flow/random";
import {
  canDraw,
  createRoomState,
  maskWord,
  nextDeadline,
  reduce,
  viewFor,
  type Command,
  type RoomState,
  type Transition,
} from "@/lib/games/aura-flow/state-machine";
import type { Word } from "@/lib/games/aura-flow/words";

const WORDS: Word[] = [
  { id: "w1", text: "gato", category: "animales", difficulty: 1 },
  { id: "w2", text: "sol", category: "naturaleza", difficulty: 1 },
  { id: "w3", text: "mate", category: "cultura", difficulty: 2 },
  { id: "w4", text: "faro", category: "lugares", difficulty: 2 },
  { id: "w5", text: "dulce de leche", category: "cultura", difficulty: 3 },
  { id: "w6", text: "obelisco", category: "cultura", difficulty: 3 },
];
const T = DEFAULT_TIMINGS;
const BOARD = { kind: "board" } as const;

/** Driver de pruebas: aplica comandos sobre un reloj controlado. */
class Sim {
  now = 0;
  last!: Transition;
  constructor(public state: RoomState) {}

  run(command: Command): Transition {
    this.last = reduce(this.state, command, { now: this.now, words: WORDS, timings: T });
    this.state = this.last.state;
    return this.last;
  }

  ok(command: Command): Transition {
    const t = this.run(command);
    expect(t.error, `${command.type}: ${t.error?.message}`).toBeNull();
    return t;
  }

  err(command: Command) {
    const before = this.state;
    const t = this.run(command);
    expect(t.state).toBe(before);
    return t.error?.code;
  }

  advance(ms: number): Transition {
    this.now += ms;
    return this.ok({ type: "tick" });
  }

  get round() {
    return this.state.round!;
  }

  get drawer() {
    return this.round.drawerId;
  }

  guesser(index = 0) {
    return this.state.players.filter((p) => p.id !== this.drawer && p.connected)[index]!.id;
  }

  /** Lleva la ronda actual hasta DRAWING eligiendo la opción indicada. */
  toDrawing(index = 0) {
    expect(this.state.phase).toBe("ROUND_INTRO");
    this.advance(T.roundIntroMs);
    expect(this.state.phase).toBe("CHOOSING");
    this.ok({ type: "word.choose", playerId: this.drawer, index });
    expect(this.state.phase).toBe("DRAWING");
  }
}

function lobby(players = 3, seed = 42, settings = {}): Sim {
  const sim = new Sim(createRoomState("ABCD", seed, settings));
  for (let i = 1; i <= players; i++) {
    sim.ok({ type: "player.join", playerId: `p${i}`, name: `Jugador${i}`, color: i % 8 });
  }
  return sim;
}

function started(players = 3, seed = 42, settings = {}): Sim {
  const sim = lobby(players, seed, settings);
  sim.ok({ type: "game.start", by: BOARD });
  return sim;
}

describe("lobby", () => {
  it("el primer jugador es anfitrión y los nombres repetidos se desambiguan", () => {
    const sim = lobby(1);
    sim.ok({ type: "player.join", playerId: "x", name: "jugador1", color: 0 });
    sim.ok({ type: "player.join", playerId: "y", name: "   ", color: 0 });
    expect(sim.state.hostId).toBe("p1");
    expect(sim.state.players.map((p) => p.name)).toEqual(["Jugador1", "jugador1 2", "Jugador 3"]);
  });

  it("limpia nombres: caracteres de control y largo máximo", () => {
    const sim = lobby(0);
    sim.ok({
      type: "player.join",
      playerId: "a",
      name: "Ana\u0000​  María de los Ángeles",
      color: 0,
    });
    expect(sim.state.players[0]!.name).toBe("Ana María de los");
  });

  it(`admite hasta ${MAX_PLAYERS} jugadores`, () => {
    const sim = lobby(MAX_PLAYERS);
    expect(sim.err({ type: "player.join", playerId: "extra", name: "Extra", color: 0 })).toBe(
      "room_full",
    );
  });

  it("solo el anfitrión o la TV cambian ajustes, y solo antes de jugar", () => {
    const sim = lobby(2);
    expect(
      sim.err({ type: "settings.update", by: { kind: "player", id: "p2" }, settings: {} }),
    ).toBe("not_host");
    sim.ok({
      type: "settings.update",
      by: { kind: "player", id: "p1" },
      settings: { drawSeconds: 500 },
    });
    expect(sim.state.settings.drawSeconds).toBe(120);
    sim.ok({ type: "game.start", by: BOARD });
    expect(sim.err({ type: "settings.update", by: BOARD, settings: { mode: "marathon" } })).toBe(
      "bad_phase",
    );
  });

  it("no arranca con menos de 2 jugadores conectados", () => {
    const sim = lobby(2);
    sim.ok({ type: "player.connection", playerId: "p2", connected: false });
    expect(sim.err({ type: "game.start", by: BOARD })).toBe("not_enough_players");
    expect(sim.err({ type: "game.start", by: { kind: "player", id: "p2" } })).toBe("not_host");
  });

  it("calcula rondas automáticas: 2 por jugador, mínimo 6", () => {
    expect(started(2).state.totalRounds).toBe(6);
    expect(started(5).state.totalRounds).toBe(10);
    expect(started(3, 1, { rounds: 4 }).state.totalRounds).toBe(4);
    expect(started(3, 1, { mode: "marathon" }).state.totalRounds).toBeNull();
  });
});

describe("ronda", () => {
  it("recorre ROUND_INTRO → CHOOSING → DRAWING con sus tiempos", () => {
    const sim = started();
    expect(sim.state.phaseEndsAt).toBe(T.roundIntroMs);
    expect(sim.last.boardReset).toBe(true);
    sim.advance(T.roundIntroMs - 1);
    expect(sim.state.phase).toBe("ROUND_INTRO");
    sim.advance(1);
    expect(sim.state.phase).toBe("CHOOSING");
    expect(sim.round.options.map((w) => w.difficulty)).toEqual([1, 2, 3]);
    expect(sim.err({ type: "word.choose", playerId: sim.guesser(), index: 0 })).toBe("not_drawer");
    expect(sim.err({ type: "word.choose", playerId: sim.drawer, index: 2 + 1 })).toBe("bad_choice");
    const t = sim.ok({ type: "word.choose", playerId: sim.drawer, index: 1 });
    expect(t.boardReset).toBe(true);
    expect(sim.state.phase).toBe("DRAWING");
    expect(sim.round.word!.difficulty).toBe(2);
    expect(sim.state.phaseEndsAt).toBe(sim.now + 75_000);
    expect(canDraw(sim.state, sim.drawer)).toBe(true);
    expect(canDraw(sim.state, sim.guesser())).toBe(false);
  });

  it("si quien dibuja no elige, se asigna una opción al vencer el tiempo", () => {
    const sim = started();
    sim.advance(T.roundIntroMs);
    const options = sim.round.options.map((w) => w.id);
    sim.advance(T.choosingMs);
    expect(sim.state.phase).toBe("DRAWING");
    expect(options).toContain(sim.round.word!.id);
  });

  it("un acierto resuelve la ronda para todo el equipo y suma Aura", () => {
    const sim = started();
    sim.toDrawing(0);
    const solver = sim.guesser(1);
    expect(sim.err({ type: "guess", playerId: sim.drawer, text: "x" })).toBe("is_drawer");
    const miss = sim.ok({ type: "guess", playerId: sim.guesser(0), text: "perro" });
    expect(miss.events[0]!.msg).toMatchObject({ type: "guess.feed", near: false });
    sim.now += 15_000;
    const t = sim.ok({
      type: "guess",
      playerId: solver,
      text: ` ${sim.round.word!.text.toUpperCase()}! `,
    });
    expect(sim.state.phase).toBe("REVEAL");
    expect(t.events.map((e) => e.msg.type)).toEqual(["guess.solved", "round.ended"]);
    expect(sim.round).toMatchObject({ solvedBy: solver, outcome: "solved" });
    expect(sim.state.team).toMatchObject({
      aura: 140,
      maxAura: 150,
      combo: 1,
      solvedCount: 1,
      sparks: 3,
    });
  });

  it("un intento cercano avisa '¡Casi!' sin resolver", () => {
    const sim = started();
    sim.toDrawing(0);
    const word = sim.round.word!.text;
    const t = sim.ok({ type: "guess", playerId: sim.guesser(), text: `${word.slice(0, -1)}x` });
    expect(sim.state.phase).toBe("DRAWING");
    expect(t.events[0]!.msg).toMatchObject({ type: "guess.feed", near: word.length >= 4 });
  });

  it("sin acierto, la ronda cuesta una chispa y corta el combo", () => {
    const sim = started();
    sim.toDrawing(0);
    sim.ok({ type: "guess", playerId: sim.guesser(), text: sim.round.word!.text });
    sim.advance(T.revealMs);
    sim.toDrawing(0);
    sim.advance(75_000);
    expect(sim.state.phase).toBe("REVEAL");
    expect(sim.round.outcome).toBe("unsolved");
    expect(sim.state.team).toMatchObject({ sparks: 2, combo: 0, bestCombo: 1, playedCount: 2 });
  });

  it("rota quien dibuja: todos dibujan la misma cantidad de veces", () => {
    const sim = started(3);
    const drawers: string[] = [];
    while (sim.state.phase !== "RESULTS") {
      drawers.push(sim.drawer);
      sim.toDrawing(0);
      sim.advance(75_000);
      sim.advance(T.revealMs);
    }
    expect(drawers).toHaveLength(6);
    for (const id of ["p1", "p2", "p3"]) expect(drawers.filter((d) => d === id)).toHaveLength(2);
    for (let i = 1; i < drawers.length; i++) expect(drawers[i]).not.toBe(drawers[i - 1]);
  });

  it("el modo clásico termina al completar las rondas, con estrellas", () => {
    const sim = started(2, 42, { rounds: 2 });
    for (let i = 0; i < 2; i++) {
      sim.toDrawing(0);
      sim.ok({ type: "guess", playerId: sim.guesser(), text: sim.round.word!.text });
      sim.advance(T.revealMs);
    }
    expect(sim.state.phase).toBe("RESULTS");
    expect(sim.last.events.at(-1)!.msg.type).toBe("game.ended");
    expect(sim.state.result).toMatchObject({ mode: "classic", solvedCount: 2, roundsPlayed: 2 });
    expect(sim.state.result!.stars).toBeGreaterThanOrEqual(2);
  });

  it("el maratón termina al perder las 3 chispas", () => {
    const sim = started(2, 42, { mode: "marathon" });
    for (let i = 0; i < 3; i++) {
      sim.toDrawing(0);
      sim.advance(75_000);
      sim.advance(T.revealMs);
    }
    expect(sim.state.phase).toBe("RESULTS");
    expect(sim.state.result).toMatchObject({ mode: "marathon", stars: null, roundsPlayed: 3 });
  });

  it("el modo relámpago usa 40 s y palabras más fáciles", () => {
    const sim = started(2, 42, { mode: "lightning", extraSeconds: 5 });
    sim.advance(T.roundIntroMs);
    expect(sim.round.options.map((w) => w.difficulty)).toEqual([1, 1, 2]);
    sim.ok({ type: "word.choose", playerId: sim.drawer, index: 0 });
    expect(sim.state.phaseEndsAt! - sim.now).toBe(45_000);
  });

  it("revancha desde RESULTS: reinicia equipo y contadores", () => {
    const sim = started(2, 42, { rounds: 2 });
    for (let i = 0; i < 2; i++) {
      sim.toDrawing(0);
      sim.advance(75_000);
      sim.advance(T.revealMs);
    }
    sim.ok({ type: "game.start", by: { kind: "player", id: "p1" } });
    expect(sim.state.phase).toBe("ROUND_INTRO");
    expect(sim.state.team).toMatchObject({ aura: 0, sparks: 3, hintsLeft: 3, playedCount: 0 });
    expect(sim.state.result).toBeNull();
  });
});

describe("historial y votos", () => {
  function finished(rounds = 2) {
    const sim = started(3, 42, { rounds });
    for (let i = 0; i < rounds; i++) {
      sim.toDrawing(0);
      if (i === 0) {
        sim.now += 4_000;
        sim.ok({ type: "guess", playerId: sim.guesser(), text: sim.round.word!.text });
      } else {
        sim.advance(75_000);
      }
      sim.advance(T.revealMs);
    }
    expect(sim.state.phase).toBe("RESULTS");
    return sim;
  }

  it("registra cada ronda con su resultado y tiempo", () => {
    const sim = finished();
    const [first, second] = sim.state.result!.rounds;
    expect(first).toMatchObject({ index: 0, outcome: "solved", solveMs: 4_000, hintsUsed: 0 });
    expect(first!.solvedBy).not.toBeNull();
    expect(second).toMatchObject({ index: 1, outcome: "unsolved", solveMs: null, solvedBy: null });
  });

  it("cada jugador vota un dibujo; puede cambiar el voto", () => {
    const sim = finished();
    sim.ok({ type: "drawing.vote", playerId: "p1", round: 0 });
    sim.ok({ type: "drawing.vote", playerId: "p2", round: 0 });
    sim.ok({ type: "drawing.vote", playerId: "p3", round: 1 });
    expect(viewFor(sim.state, BOARD, sim.now).votes).toEqual([
      { round: 0, count: 2 },
      { round: 1, count: 1 },
    ]);
    sim.ok({ type: "drawing.vote", playerId: "p1", round: 1 });
    expect(viewFor(sim.state, { kind: "player", id: "p1" }, sim.now).yourVote).toBe(1);
    expect(viewFor(sim.state, BOARD, sim.now).votes[0]).toEqual({ round: 1, count: 2 });
  });

  it("solo se vota en RESULTS y a rondas con dibujo", () => {
    const sim = started(3);
    expect(sim.err({ type: "drawing.vote", playerId: "p1", round: 0 })).toBe("bad_phase");
    const done = finished();
    expect(done.err({ type: "drawing.vote", playerId: "p1", round: 9 })).toBe("bad_vote");
  });

  it("la revancha borra historial y votos", () => {
    const sim = finished();
    sim.ok({ type: "drawing.vote", playerId: "p1", round: 0 });
    sim.ok({ type: "game.start", by: BOARD });
    expect(sim.state.history).toEqual([]);
    expect(viewFor(sim.state, BOARD, sim.now).votes).toEqual([]);
  });
});

describe("pistas, pasar y reportes", () => {
  it("la primera pista revela la primera letra; nunca se revela la palabra entera", () => {
    const sim = started();
    sim.toDrawing(0); // "gato" o "sol" (dificultad 1)
    const word = sim.round.word!.text;
    const t = sim.ok({ type: "hint.use", playerId: sim.guesser() });
    expect(t.events[0]!.msg).toMatchObject({
      type: "hint.revealed",
      mask: word[0] + "_".repeat(word.length - 1),
      hintsLeft: 2,
    });
    expect(sim.err({ type: "hint.use", playerId: sim.drawer })).toBe("is_drawer");
    let guard = 0;
    while (sim.run({ type: "hint.use", playerId: sim.guesser() }).error === null) guard++;
    expect(["no_letters_left", "no_hints"]).toContain(sim.last.error!.code);
    expect(guard).toBeLessThanOrEqual(2);
    expect(maskWord(word, sim.round.revealed)).toContain("_");
  });

  it("las pistas son 3 por partida y bajan el puntaje de la ronda", () => {
    const sim = started();
    sim.advance(T.roundIntroMs);
    sim.ok({ type: "word.choose", playerId: sim.drawer, index: 2 }); // palabra larga
    for (let i = 0; i < 3; i++) sim.ok({ type: "hint.use", playerId: sim.guesser() });
    expect(sim.err({ type: "hint.use", playerId: sim.guesser() })).toBe("no_hints");
    sim.ok({ type: "guess", playerId: sim.guesser(), text: sim.round.word!.text });
    expect(sim.round.points).toBe(Math.round(220 * 1.5 * (1 - 0.6)));
  });

  it("pasar cambia la palabra (misma dificultad) una sola vez y limpia el tablero", () => {
    const sim = started();
    sim.toDrawing(1);
    const before = sim.round.word!;
    expect(sim.err({ type: "word.pass", playerId: sim.guesser() })).toBe("not_drawer");
    const t = sim.ok({ type: "word.pass", playerId: sim.drawer });
    expect(t.boardReset).toBe(true);
    expect(sim.round.word!.id).not.toBe(before.id);
    expect(sim.round.word!.difficulty).toBe(before.difficulty);
    expect(sim.err({ type: "word.pass", playerId: sim.drawer })).toBe("already_passed");
  });

  it("la mitad de los adivinadores puede anular la ronda sin penalidad", () => {
    const sim = started(5);
    sim.toDrawing(0);
    sim.ok({ type: "cheat.report", playerId: sim.guesser(0) });
    expect(sim.err({ type: "cheat.report", playerId: sim.guesser(0) })).toBe("already_reported");
    expect(sim.state.phase).toBe("DRAWING");
    sim.ok({ type: "cheat.report", playerId: sim.guesser(1) });
    expect(sim.state.phase).toBe("REVEAL");
    expect(sim.round.outcome).toBe("voided");
    expect(sim.state.team).toMatchObject({ sparks: 3, playedCount: 0, maxAura: 0 });
  });
});

describe("conexiones", () => {
  it("si quien dibuja se desconecta, hay 10 s de gracia antes de reiniciar la ronda", () => {
    const sim = started(3);
    sim.toDrawing(0);
    const drawer = sim.drawer;
    sim.ok({ type: "player.connection", playerId: drawer, connected: false });
    expect(nextDeadline(sim.state)).toBe(sim.now + T.drawerGraceMs);
    sim.advance(T.drawerGraceMs);
    expect(sim.last.events[0]!.msg).toEqual({
      type: "round.restarted",
      reason: "drawer_disconnected",
    });
    expect(sim.state.phase).toBe("ROUND_INTRO");
    expect(sim.drawer).not.toBe(drawer);
    expect(sim.state.roundsPlayed).toBe(0);
  });

  it("si vuelve a tiempo, la ronda sigue", () => {
    const sim = started(3);
    sim.toDrawing(0);
    const drawer = sim.drawer;
    sim.ok({ type: "player.connection", playerId: drawer, connected: false });
    sim.now += 5_000;
    sim.ok({ type: "player.connection", playerId: drawer, connected: true });
    expect(sim.state.drawerGraceEndsAt).toBeNull();
    sim.advance(T.drawerGraceMs);
    expect(sim.state.phase).toBe("DRAWING");
    expect(sim.drawer).toBe(drawer);
  });

  it("el anfitrión pasa al siguiente conectado si se desconecta o se va", () => {
    const sim = lobby(3);
    sim.ok({ type: "player.connection", playerId: "p1", connected: false });
    expect(sim.state.hostId).toBe("p2");
    sim.ok({ type: "player.leave", playerId: "p2" });
    expect(sim.state.hostId).toBe("p3");
    expect(sim.last.removedPlayerIds).toEqual(["p2"]);
  });

  it("expulsar: solo anfitrión o TV, nunca a uno mismo; avisa al expulsado", () => {
    const sim = lobby(3);
    expect(sim.err({ type: "player.kick", by: { kind: "player", id: "p2" }, playerId: "p3" })).toBe(
      "not_host",
    );
    expect(sim.err({ type: "player.kick", by: { kind: "player", id: "p1" }, playerId: "p1" })).toBe(
      "cannot_kick_self",
    );
    const t = sim.ok({ type: "player.kick", by: { kind: "player", id: "p1" }, playerId: "p3" });
    expect(t.events[0]).toEqual({ to: { kind: "player", id: "p3" }, msg: { type: "kicked" } });
    expect(sim.state.players.map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("si se va quien dibuja, la ronda se reinicia; con menos de 2 se vuelve al lobby", () => {
    const sim = started(3);
    sim.toDrawing(0);
    sim.ok({ type: "player.leave", playerId: sim.drawer });
    expect(sim.state.phase).toBe("ROUND_INTRO");
    sim.ok({ type: "player.leave", playerId: sim.drawer });
    expect(sim.state.phase).toBe("LOBBY");
    expect(sim.last.events.map((e) => e.msg.type)).toContain("game.aborted");
  });
});

describe("vista redactada", () => {
  it("la TV nunca ve la palabra mientras se dibuja; quien dibuja sí", () => {
    const sim = started();
    sim.advance(T.roundIntroMs);
    const choosingBoard = viewFor(sim.state, BOARD, sim.now);
    const choosingDrawer = viewFor(sim.state, { kind: "player", id: sim.drawer }, sim.now);
    expect(choosingBoard.round!.options).toBeNull();
    expect(choosingDrawer.round!.options).toHaveLength(3);

    sim.ok({ type: "word.choose", playerId: sim.drawer, index: 2 });
    const word = sim.round.word!.text;
    const board = viewFor(sim.state, BOARD, sim.now);
    const guesser = viewFor(sim.state, { kind: "player", id: sim.guesser() }, sim.now);
    const drawer = viewFor(sim.state, { kind: "player", id: sim.drawer }, sim.now);
    for (const view of [board, guesser]) {
      expect(view.round!.word).toBeNull();
      expect(JSON.stringify(view)).not.toContain(word);
      expect(view.round!.mask).toBe(maskWord(word, []));
    }
    expect(drawer.round!.word).toBe(word);
    expect(drawer.role).toBe("drawer");
    expect(board.role).toBe("board");
    expect(guesser.role).toBe("guesser");

    sim.advance(75_000);
    expect(viewFor(sim.state, BOARD, sim.now).round!.word).toBe(word);
  });

  it("las vistas cumplen el esquema del protocolo", () => {
    const sim = started();
    sim.toDrawing(0);
    expect(RoomViewSchema.safeParse(viewFor(sim.state, BOARD, sim.now)).success).toBe(true);
  });
});

describe("propiedades (fuzz)", () => {
  /** Secuencias aleatorias de comandos: la máquina nunca lanza ni rompe invariantes. */
  it("ninguna secuencia de comandos deja la sala en un estado inválido", () => {
    let seed = 2024;
    const rand = (n: number) => {
      const [value, next] = nextRandom(seed);
      seed = next;
      return Math.floor(value * n);
    };
    const visited = new Set<string>();
    for (let game = 0; game < 40; game++) {
      const sim = lobby(2 + rand(5), seed);
      let joined = 10;
      for (let step = 0; step < 300; step++) {
        const ids = sim.state.players.map((p) => p.id);
        const anyId = ids[rand(ids.length)] ?? "nadie";
        const commands: Command[] = [
          { type: "tick" },
          { type: "game.start", by: BOARD },
          { type: "word.choose", playerId: anyId, index: rand(3) },
          { type: "guess", playerId: anyId, text: ["gato", "mate", "obelisco", "nada"][rand(4)]! },
          { type: "hint.use", playerId: anyId },
          { type: "word.pass", playerId: anyId },
          { type: "cheat.report", playerId: anyId },
          { type: "player.connection", playerId: anyId, connected: rand(2) === 0 },
          { type: "player.leave", playerId: anyId },
          { type: "player.kick", by: BOARD, playerId: anyId },
          { type: "player.join", playerId: `n${joined++}`, name: "Nuevo", color: rand(8) },
          { type: "drawing.vote", playerId: anyId, round: rand(8) },
          { type: "game.start", by: { kind: "player", id: anyId } },
          { type: "profile.update", playerId: anyId, name: "Otro nombre", color: rand(8) },
          {
            type: "settings.update",
            by: BOARD,
            settings: { mode: (["classic", "marathon"] as const)[rand(2)], rounds: 2 },
          },
        ];
        // El reloj y el arranque pesan más: así las partidas llegan a terminar.
        const weighted: Command[] = [
          ...commands,
          ...Array<Command>(6).fill({ type: "tick" }),
          commands[1]!,
        ];
        const pick =
          rand(10) < 2 ? commands[rand(commands.length)]! : weighted[rand(weighted.length)]!;
        sim.now += rand(4) === 0 ? 20_000 : rand(2_000);
        sim.run(pick);
        const s = sim.state;
        visited.add(s.phase);

        expect(s.players.length).toBeLessThanOrEqual(MAX_PLAYERS);
        expect(new Set(s.players.map((p) => p.id)).size).toBe(s.players.length);
        if (s.hostId !== null) expect(ids.concat(s.players.map((p) => p.id))).toContain(s.hostId);
        expect(s.team.sparks).toBeGreaterThanOrEqual(0);
        expect(s.team.hintsLeft).toBeGreaterThanOrEqual(0);
        if (["ROUND_INTRO", "CHOOSING", "DRAWING"].includes(s.phase)) {
          expect(s.players.some((p) => p.id === s.round?.drawerId)).toBe(true);
          expect(s.phaseEndsAt).not.toBeNull();
        }
        if (s.phase === "DRAWING") {
          expect(s.round!.word).not.toBeNull();
          const board = viewFor(s, BOARD, sim.now);
          expect(board.round!.word).toBeNull();
          expect(RoomViewSchema.safeParse(board).success).toBe(true);
        }
        if (s.phase === "LOBBY" || s.phase === "RESULTS") expect(s.round).toBeNull();
        // Historial y votos: solo rondas jugadas, votos solo en RESULTS y de jugadores reales.
        expect(s.history.map((r) => r.index)).toEqual(s.history.map((_, i) => i));
        if (s.phase !== "RESULTS") expect(Object.keys(s.votes)).toHaveLength(0);
        for (const round of Object.values(s.votes)) {
          expect(s.history.some((r) => r.index === round && r.outcome !== "voided")).toBe(true);
        }
      }
    }
    // El fuzz solo sirve si recorre todas las fases.
    expect([...visited].sort()).toEqual(
      ["CHOOSING", "DRAWING", "LOBBY", "RESULTS", "REVEAL", "ROUND_INTRO"].sort(),
    );
  });

  it("es determinista: misma semilla y comandos ⇒ mismo estado", () => {
    const play = () => {
      const sim = started(4, 99);
      sim.toDrawing(1);
      sim.ok({ type: "hint.use", playerId: sim.guesser() });
      sim.ok({ type: "hint.use", playerId: sim.guesser() });
      sim.advance(75_000);
      sim.advance(T.revealMs);
      return sim.state;
    };
    expect(play()).toEqual(play());
  });
});
