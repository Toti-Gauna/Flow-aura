import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_TIMINGS } from "@/lib/games/aura-flow/constants";
import type { Room } from "@/lib/games/aura-flow/engine/room";
import type { GameReport } from "@/lib/games/aura-flow/meta/events";
import type { StrokeChunk } from "@/lib/games/aura-flow/protocol";
import { createMemoryHub, type MemoryHub } from "@/lib/games/aura-flow/realtime/memory-transport";

import { flush, ManualClock, TestClient } from "./helpers";

const T = DEFAULT_TIMINGS;
let clock: ManualClock;
let hub: MemoryHub;

beforeEach(() => {
  clock = new ManualClock();
  hub = createMemoryHub({
    now: () => clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    newSeed: () => 7,
    rateLimit: { capacity: 50, refillPerSecond: 10, maxViolations: 5 },
  });
});

afterEach(() => hub.dispose());

const chunk = (seq: number, strokeId = "s1"): StrokeChunk => ({
  strokeId,
  seq,
  tool: "pen",
  color: 1,
  size: 2,
  points: [100, 200, 300, 400],
});

/** TV + N celulares ya dentro de la sala. */
async function setupRoom(players = 3) {
  const board = new TestClient(hub.connect());
  board.send({ type: "room.create" });
  await flush();
  const welcome = board.last("welcome")!;
  expect(welcome).toMatchObject({ role: "board", playerId: null });
  const code = welcome.code;
  const phones: TestClient[] = [];
  for (let i = 0; i < players; i++) {
    const phone = new TestClient(hub.connect());
    phone.send({ type: "join", code: code.toLowerCase(), name: `Jugador ${i + 1}`, color: i });
    await flush();
    phones.push(phone);
  }
  const byId = (id: string) => phones.find((p) => p.last("welcome")!.playerId === id)!;
  return { board, phones, code, byId };
}

async function toDrawing(room: Awaited<ReturnType<typeof setupRoom>>) {
  room.phones[0]!.send({ type: "game.start" });
  await flush();
  await clock.advance(T.roundIntroMs);
  const drawer = room.byId(room.board.view.round!.drawerId);
  drawer.send({ type: "word.choose", index: 0 });
  await flush();
  expect(room.board.view.phase).toBe("DRAWING");
  const guessers = room.phones.filter((p) => p !== drawer);
  return { drawer, guessers };
}

describe("gateway + transporte en memoria", () => {
  it("la TV crea la sala y los celulares entran con el código", async () => {
    const { board, phones, code } = await setupRoom(3);
    expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
    expect(board.view.players.map((p) => p.name)).toEqual(["Jugador 1", "Jugador 2", "Jugador 3"]);
    expect(board.view.role).toBe("board");
    const first = phones[0]!.last("welcome")!;
    expect(first.token).toMatch(/^[0-9a-f]{48}$/);
    expect(phones[0]!.view.hostId).toBe(first.playerId);
    expect(board.all("player.joined")).toHaveLength(3);
  });

  it("partida de punta a punta: elegir, dibujar, relay a la TV y acertar", async () => {
    const room = await setupRoom(3);
    const { board } = room;
    room.phones[1]!.send({ type: "game.start" });
    await flush();
    expect(room.phones[1]!.errors).toContain("not_host");

    const { drawer, guessers } = await toDrawing(room);
    const word = drawer.view.round!.word!;
    expect(board.view.round!.word).toBeNull();
    expect(JSON.stringify(board.inbox)).not.toContain(`"${word}"`);

    drawer.send({ type: "stroke.chunk", chunk: chunk(0) });
    drawer.send({ type: "stroke.chunk", chunk: chunk(1) });
    drawer.send({ type: "stroke.end", strokeId: "s1" });
    await flush();
    expect(board.all("stroke.relay").map((m) => m.chunk.seq)).toEqual([0, 1]);
    expect(board.all("stroke.ended")).toHaveLength(1);
    // Los celulares reciben los dos lotes unidos en uno (vista previa a ~15 Hz).
    expect(guessers[0]!.all("stroke.relay").map((m) => m.chunk.seq)).toEqual([1]);
    expect(guessers[0]!.all("stroke.relay")[0]!.chunk.points).toHaveLength(8);
    expect(drawer.all("stroke.relay")).toHaveLength(0);

    guessers[0]!.send({ type: "stroke.chunk", chunk: chunk(0, "intruso") });
    await flush();
    expect(guessers[0]!.errors).toContain("not_drawer");

    guessers[0]!.send({ type: "guess", text: "no es esto" });
    guessers[1]!.send({ type: "guess", text: word.toUpperCase() });
    await flush();
    expect(board.last("guess.feed")).toMatchObject({ text: "no es esto", near: false });
    expect(board.last("guess.solved")).toMatchObject({ word });
    expect(board.view.phase).toBe("REVEAL");
    expect(board.view.round!.word).toBe(word);
    expect(board.view.team.aura).toBeGreaterThan(0);

    await clock.advance(T.revealMs);
    expect(board.view.phase).toBe("ROUND_INTRO");
    expect(board.last("board.checkpoint")!.strokes).toEqual([]);
  });

  it("reconexión con token: recupera el rol y el dibujo", async () => {
    const room = await setupRoom(3);
    const { drawer, guessers } = await toDrawing(room);
    drawer.send({ type: "stroke.chunk", chunk: chunk(0) });
    await flush();

    const lost = guessers[0]!;
    const { token, playerId, code } = lost.last("welcome")!;
    (lost.transport as ReturnType<MemoryHub["connect"]>).simulateDrop();
    await flush();
    expect(room.board.view.players.find((p) => p.id === playerId)!.connected).toBe(false);

    const back = new TestClient(hub.connect());
    back.send({ type: "resume", code, token: token! });
    await flush();
    expect(back.last("welcome")).toMatchObject({ playerId, token });
    expect(back.last("board.checkpoint")!.strokes).toHaveLength(1);
    expect(back.view.role).toBe("guesser");
    expect(room.board.view.players.find((p) => p.id === playerId)!.connected).toBe(true);
  });

  it("la TV vuelve a su sala solo con su token", async () => {
    const { board, code } = await setupRoom(1);
    const { token } = board.last("welcome")!;
    expect(token).toMatch(/^[0-9a-f]{48}$/);

    const impostor = new TestClient(hub.connect());
    impostor.send({ type: "board.attach", code, token: "0".repeat(48) });
    await flush();
    expect(impostor.errors).toEqual(["invalid_token"]);
    impostor.send({ type: "player.kick", playerId: "x" });
    await flush();
    expect(impostor.errors).toEqual(["invalid_token", "not_in_room"]);

    const reloaded = new TestClient(hub.connect());
    reloaded.send({ type: "board.attach", code, token });
    await flush();
    expect(reloaded.last("welcome")).toMatchObject({ role: "board", code, token });
    expect(reloaded.view.players).toHaveLength(1);
  });

  it("una segunda conexión con el mismo token reemplaza a la anterior", async () => {
    const room = await setupRoom(2);
    const phone = room.phones[0]!;
    const { token, code } = phone.last("welcome")!;
    const twin = new TestClient(hub.connect());
    twin.send({ type: "resume", code, token: token! });
    await flush();
    expect(phone.transport.status).toBe("closed");
    expect(twin.view.players.every((p) => p.connected)).toBe(true);
  });

  it("si quien dibuja se cae y no vuelve en 10 s, la ronda se reinicia", async () => {
    const room = await setupRoom(3);
    const { drawer } = await toDrawing(room);
    const drawerId = drawer.last("welcome")!.playerId;
    (drawer.transport as ReturnType<MemoryHub["connect"]>).simulateDrop();
    await flush();
    await clock.advance(T.drawerGraceMs);
    expect(room.board.last("round.restarted")).toMatchObject({ reason: "drawer_disconnected" });
    expect(room.board.view.phase).toBe("ROUND_INTRO");
    expect(room.board.view.round!.drawerId).not.toBe(drawerId);
  });

  it("errores de entrada: código inexistente, token inválido, sin sala, JSON roto", async () => {
    const { code } = await setupRoom(1);
    const stranger = new TestClient(hub.connect());
    stranger.send({ type: "join", code: "ZZZZ", name: "X", color: 0 });
    stranger.send({ type: "resume", code, token: "f".repeat(48) });
    stranger.send({ type: "guess", text: "hola" });
    await flush();
    expect(stranger.errors).toEqual(["room_not_found", "invalid_token", "not_in_room"]);

    const session = hub.gateway.open({ id: "raw", send: (m) => raw.push(m), close: () => {} });
    const raw: { type: string; code?: string }[] = [];
    session.receive("{no es json");
    session.receive({ type: "join", code, name: "X", color: 99 });
    session.receive("x".repeat(20_000));
    expect(raw.map((m) => m.code)).toEqual([
      "invalid_message",
      "invalid_message",
      "invalid_message",
    ]);
  });

  it("la TV puede expulsar; el expulsado recibe aviso y su conexión se cierra", async () => {
    const room = await setupRoom(3);
    const target = room.phones[2]!;
    const targetId = target.last("welcome")!.playerId!;
    room.board.send({ type: "player.kick", playerId: targetId });
    await flush();
    expect(target.last("kicked")).toBeDefined();
    expect(target.transport.status).toBe("closed");
    expect(room.board.view.players.map((p) => p.id)).not.toContain(targetId);
  });

  it("aplica rate limit y corta conexiones abusivas", async () => {
    const abuser = new TestClient(hub.connect());
    for (let i = 0; i < 60; i++) abuser.send({ type: "ping", t: i });
    await flush(40);
    expect(abuser.all("pong")).toHaveLength(50);
    expect(abuser.errors).toEqual(["rate_limited"]);
    expect(abuser.transport.status).toBe("closed");
  });

  it("cierra salas inactivas y avisa a los clientes", async () => {
    const { board } = await setupRoom(2);
    await clock.advance(hub.gateway.options.roomIdleMs);
    expect(hub.gateway.sweep()).toBe(1);
    await flush();
    expect(board.last("room.closed")).toMatchObject({ reason: "idle" });
    expect(board.transport.status).toBe("closed");
    expect(hub.gateway.roomCount).toBe(0);
  });

  it("checkpoint periódico durante el dibujo solo si el tablero cambió", async () => {
    const room = await setupRoom(2);
    const { drawer } = await toDrawing(room);
    const before = room.board.all("board.checkpoint").length;
    drawer.send({ type: "stroke.chunk", chunk: chunk(0) });
    await flush();
    await clock.advance(5_000);
    await clock.advance(5_000);
    const checkpoints = room.board.all("board.checkpoint");
    expect(checkpoints.length).toBe(before + 1);
    expect(checkpoints.at(-1)!.strokes[0]!.points).toEqual([100, 200, 300, 400]);
  });

  it("deshacer y limpiar reenvían el tablero completo", async () => {
    const room = await setupRoom(2);
    const { drawer } = await toDrawing(room);
    drawer.send({ type: "stroke.chunk", chunk: chunk(0, "a") });
    drawer.send({ type: "stroke.chunk", chunk: chunk(0, "b") });
    drawer.send({ type: "stroke.undo" });
    await flush();
    expect(room.board.last("board.checkpoint")!.strokes.map((s) => s.strokeId)).toEqual(["a"]);
    drawer.send({ type: "board.clear" });
    await flush();
    expect(room.board.last("board.checkpoint")!.strokes).toEqual([]);
  });
});

describe("resultados: dibujos, votos y reporte", () => {
  it("guarda el dibujo final de cada ronda, lo entrega en RESULTS y reporta la partida", async () => {
    const reports: GameReport[] = [];
    hub.dispose();
    hub = createMemoryHub({
      now: () => clock.now,
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
      newSeed: () => 7,
      onGameEnded: (report) => reports.push(report),
    });
    const room = await setupRoom(2);
    room.phones[0]!.send({ type: "settings.update", settings: { rounds: 2 } });
    await flush();
    for (let i = 0; i < 2; i++) {
      const { drawer, guessers } = i === 0 ? await toDrawing(room) : await nextDrawing(room);
      drawer.send({ type: "stroke.chunk", chunk: chunk(0, `s${i}`) });
      drawer.send({ type: "stroke.end", strokeId: `s${i}` });
      await flush();
      guessers[0]!.send({ type: "drawing.get", round: i });
      guessers[0]!.send({ type: "guess", text: drawer.view.round!.word! });
      await flush();
      expect(guessers[0]!.errors).toContain("bad_phase");
      await clock.advance(T.revealMs);
    }
    const phone = room.phones[0]!;
    expect(phone.view.phase).toBe("RESULTS");
    expect(reports).toHaveLength(1);
    expect(reports[0]!.result.rounds).toHaveLength(2);
    expect(reports[0]!.players.every((p) => p.connected && p.accountId === null)).toBe(true);

    phone.send({ type: "drawing.get", round: 1 });
    phone.send({ type: "drawing.get", round: 7 });
    phone.send({ type: "drawing.vote", round: 1 });
    await flush();
    const drawings = phone.all("drawing");
    expect(drawings[0]).toMatchObject({ round: 1, strokes: [{ strokeId: "s1" }] });
    expect(drawings[1]).toMatchObject({ round: 7, strokes: [] });
    expect(room.board.view.votes).toEqual([{ round: 1, count: 1 }]);
    expect(phone.view.yourVote).toBe(1);
  });
});

async function nextDrawing(room: Awaited<ReturnType<typeof setupRoom>>) {
  await clock.advance(T.roundIntroMs);
  const drawer = room.byId(room.board.view.round!.drawerId);
  drawer.send({ type: "word.choose", index: 0 });
  await flush();
  return { drawer, guessers: room.phones.filter((p) => p !== drawer) };
}

describe("estabilidad", () => {
  it("20 rondas con entradas y salidas: la memoria de la sala no crece", async () => {
    const room = await setupRoom(3);
    room.phones[0]!.send({ type: "settings.update", settings: { rounds: 20 } });
    await flush();
    const footprints: Room["footprint"][] = [];
    const server = hub.gateway.getRoom(room.code)!;
    for (let i = 0; i < 20; i++) {
      const { drawer, guessers } = i === 0 ? await toDrawing(room) : await nextDrawing(room);
      for (let s = 0; s < 12; s++) {
        drawer.send({ type: "stroke.chunk", chunk: chunk(0, `r${i}-${s}`) });
        drawer.send({ type: "stroke.end", strokeId: `r${i}-${s}` });
      }
      await flush();
      expect(server.footprint.strokes).toBe(12);
      // Alguien entra y se va en cada ronda.
      const visitor = new TestClient(hub.connect());
      visitor.send({ type: "join", code: room.code, name: `Visita ${i}`, color: 3 });
      await flush();
      visitor.send({ type: "guess", text: "visita" });
      visitor.send({ type: "leave" });
      await flush();
      guessers[i % guessers.length]!.send({ type: "guess", text: drawer.view.round!.word! });
      await flush();
      await clock.advance(T.revealMs);
      footprints.push(server.footprint);
    }
    expect(room.board.view.phase).toBe("RESULTS");
    const last = footprints.at(-1)!;
    // En resultados el último dibujo sigue en el tablero hasta la revancha.
    expect(last).toMatchObject({
      members: 4,
      tokens: 3,
      guessBuckets: 3,
      strokes: 12,
      history: 20,
    });
    expect(last.drawings).toBe(20);
    // Lo que depende de la cantidad de personas quedó igual desde la primera ronda.
    for (const footprint of footprints) {
      expect(footprint.tokens).toBe(3);
      expect(footprint.members).toBe(4);
      expect(footprint.guessBuckets).toBeLessThanOrEqual(3);
    }

    // La revancha suelta los dibujos y el historial de la partida anterior.
    room.phones[0]!.send({ type: "game.start" });
    await flush();
    expect(server.footprint).toMatchObject({ drawings: 0, history: 0, strokes: 0 });
  });
});
