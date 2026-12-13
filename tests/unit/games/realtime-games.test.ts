// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { WebSocket as WsClient } from "ws";

import { GARABATO_PATH, type GarabatoServerMessage } from "@/lib/games/garabato/protocol";
import { createSalaClient } from "@/lib/games/sala/client";
import { SALA_PATH } from "@/lib/games/sala/protocol";
import { createRealtimeServer, type RealtimeServer } from "@/services/realtime/src/server";

async function until(condition: () => boolean, what: string, timeoutMs = 3000): Promise<void> {
  const started = Date.now();
  while (!condition()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Timeout esperando ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("juegos sobre el servicio realtime (WebSocket real)", () => {
  let server: RealtimeServer;
  let url: string;

  beforeAll(async () => {
    server = createRealtimeServer({
      port: 0,
      host: "127.0.0.1",
      production: false,
      allowedOrigins: [],
    });
    url = `ws://127.0.0.1:${await server.start()}`;
  });

  afterAll(() => server.stop());

  it("sala: la pantalla y dos celulares juegan, y un celular vuelve a su lugar", async () => {
    const WebSocketImpl = WsClient as unknown as typeof WebSocket;
    const options = { url: `${url}${SALA_PATH}`, WebSocketImpl };
    const screen = createSalaClient({ ...options, storage: memoryStorage() });
    screen.host("ludo");
    await until(() => screen.getSnapshot().room !== null, "la sala");
    const code = screen.getSnapshot().room!.code;
    const inputs: unknown[] = [];
    screen.onInput((from, data) => inputs.push({ from, data }));

    const phoneStorage = memoryStorage();
    const ana = createSalaClient({ ...options, storage: phoneStorage });
    ana.join(code, "Ana");
    const beto = createSalaClient({ ...options, storage: memoryStorage() });
    beto.join(code.toLowerCase(), "Beto");
    await until(() => screen.getSnapshot().room?.players.length === 2, "los dos celulares");
    await until(() => ana.getSnapshot().you !== null, "el lugar de Ana");
    const anaId = ana.getSnapshot().you!;

    ana.input({ roll: true });
    await until(() => inputs.length === 1, "la entrada");
    expect(inputs[0]).toEqual({ from: anaId, data: { roll: true } });

    screen.state({ turn: anaId });
    screen.state({ dice: 6 }, anaId);
    await until(() => beto.getSnapshot().shared !== undefined, "el estado público");
    await until(() => ana.getSnapshot().mine !== undefined, "el estado privado");
    expect(beto.getSnapshot().shared).toEqual({ turn: anaId });
    expect(beto.getSnapshot().mine).toBeUndefined();
    expect(ana.getSnapshot().mine).toEqual({ dice: 6 });

    // Se recarga la página del celular: mismo lugar, mismo estado.
    ana.dispose();
    await until(
      () => screen.getSnapshot().room?.players.find((p) => p.id === anaId)?.connected === false,
      "el corte de Ana",
    );
    const anaAgain = createSalaClient({ ...options, storage: phoneStorage });
    anaAgain.join(code, "Ana");
    await until(() => anaAgain.getSnapshot().mine !== undefined, "el estado al volver");
    expect(anaAgain.getSnapshot().you).toBe(anaId);
    expect(screen.getSnapshot().room?.players).toHaveLength(2);

    screen.leave({ end: true });
    await until(() => beto.getSnapshot().ended, "el cierre de la sala");
    expect(server.sala.roomCount).toBe(0);
    anaAgain.dispose();
    beto.dispose();
  });

  it("garabato: una sala online de punta a punta", async () => {
    const open = async () => {
      const ws = new WsClient(`${url}${GARABATO_PATH}`);
      const sent: GarabatoServerMessage[] = [];
      ws.on("message", (data) => sent.push(JSON.parse(data.toString()) as GarabatoServerMessage));
      await new Promise((resolve) => ws.once("open", resolve));
      const last = <T extends GarabatoServerMessage["t"]>(type: T) =>
        [...sent].reverse().find((m) => m.t === type) as
          Extract<GarabatoServerMessage, { t: T }> | undefined;
      return { ws, sent, last, send: (message: object) => ws.send(JSON.stringify(message)) };
    };
    const ana = await open();
    ana.send({ t: "create", name: "Ana", color: "#00ddb3", language: "es-AR" });
    await until(() => ana.last("welcome") !== undefined, "la sala");
    const code = ana.last("welcome")!.code;
    const beto = await open();
    beto.send({ t: "join", code, name: "Beto", color: "#ff5c8a" });
    await until(() => ana.last("room")?.room.players.length === 2, "Beto en la sala");

    ana.send({ t: "start" });
    await until(() => ana.last("choices") !== undefined, "las palabras");
    ana.send({ t: "pick", index: 1 });
    await until(() => ana.last("word") !== undefined, "la palabra");
    ana.send({ t: "stroke", stroke: { id: 1, color: 2, size: 1, points: [0, 0, 5000, 5000] } });
    await until(() => beto.last("stroke") !== undefined, "el trazo");

    beto.send({ t: "guess", text: ana.last("word")!.text });
    await until(() => beto.last("room")?.room.phase === "reveal", "el final del turno");
    const room = beto.last("room")!.room;
    expect(room.word).toBe(ana.last("word")!.text);
    expect(room.players.every((player) => player.score > 0)).toBe(true);
    expect(server.garabato.roomCount).toBe(1);
    ana.ws.close();
    beto.ws.close();
  });

  it("/health cuenta las salas de cada juego", async () => {
    const response = await fetch(`${url.replace("ws", "http")}/health`);
    expect(await response.json()).toMatchObject({ ok: true, salas: 0 });
  });
});
