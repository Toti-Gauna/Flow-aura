/**
 * `pnpm load:test`: prueba de carga del servicio realtime. Abre varias salas completas
 * (TV + 8 celulares) contra un servicio real, con quien dibuja mandando lotes de 8 puntos a
 * 30 Hz y el resto adivinando, y mide el tráfico que sale del servidor por sala y la
 * latencia trazo → TV. Falla (código 1) si alguna sala supera 40 KB/s.
 *
 *   pnpm load:test                       # levanta el servicio en este proceso
 *   pnpm load:test -- --rooms 20 --seconds 30 --url ws://host:4001
 */
import { parseArgs } from "node:util";

import type { ClientMessage, ServerMessage } from "../lib/games/aura-flow/protocol";
import type { RealtimeTransport } from "../lib/games/aura-flow/realtime/transport";
import { createWsTransport } from "../lib/games/aura-flow/realtime/ws-transport";
import { encodePoints } from "../lib/games/aura-flow/stroke/codec";
import { createRealtimeServer } from "../services/realtime/src/server";

const BUDGET_BYTES_PER_SECOND = 40 * 1024;
const PLAYERS = 8;
const CHUNK_HZ = 30;
const POINTS_PER_CHUNK = 8;

const { values } = parseArgs({
  // `pnpm load:test -- --rooms 5` deja un "--" suelto en argv.
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    rooms: { type: "string", default: "10" },
    seconds: { type: "string", default: "20" },
    url: { type: "string" },
  },
});
const ROOMS = Number(values.rooms);
const SECONDS = Number(values.seconds);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const bytesByType = new Map<string, number>();

class Bot {
  readonly inbox: ServerMessage[] = [];
  bytesIn = 0;
  constructor(readonly transport: RealtimeTransport) {
    transport.onMessage((message) => {
      const size = JSON.stringify(message).length;
      this.bytesIn += size;
      bytesByType.set(message.type, (bytesByType.get(message.type) ?? 0) + size);
      this.inbox.push(message);
      if (this.inbox.length > 200) this.inbox.splice(0, 100);
    });
    transport.connect();
  }
  send(message: ClientMessage) {
    this.transport.send(message);
  }
  last<T extends ServerMessage["type"]>(type: T) {
    return this.inbox.findLast((m): m is Extract<ServerMessage, { type: T }> => m.type === type);
  }
  async waitFor<T extends ServerMessage["type"]>(
    type: T,
    predicate: (m: Extract<ServerMessage, { type: T }>) => boolean = () => true,
    timeoutMs = 10_000,
  ) {
    const started = Date.now();
    for (;;) {
      const found = this.inbox.find(
        (m): m is Extract<ServerMessage, { type: T }> => m.type === type && predicate(m as never),
      );
      if (found) return found;
      if (Date.now() - started > timeoutMs) throw new Error(`Timeout esperando ${type}`);
      await sleep(5);
    }
  }
}

async function open(url: string): Promise<Bot> {
  const bot = new Bot(createWsTransport({ url }));
  const started = Date.now();
  while (bot.transport.status !== "open") {
    if (Date.now() - started > 10_000) throw new Error("No se pudo abrir el WebSocket");
    await sleep(5);
  }
  return bot;
}

interface RoomResult {
  bytesPerSecond: number;
  latencies: number[];
}

async function playRoom(url: string, stopAt: number, warmupUntil: number): Promise<RoomResult> {
  const board = await open(url);
  board.send({ type: "room.create", settings: { rounds: 30 } });
  const { code } = await board.waitFor("welcome");
  const phones = await Promise.all(Array.from({ length: PLAYERS }, () => open(url)));
  phones.forEach((phone, i) => phone.send({ type: "join", code, name: `Bot ${i}`, color: i }));
  await board.waitFor("room.state", (m) => m.view.players.length === PLAYERS);
  phones[0]!.send({ type: "game.start" });
  const choosing = await board.waitFor("room.state", (m) => m.view.phase === "CHOOSING");
  const drawer = phones.find((p) => p.last("welcome")!.playerId === choosing.view.round!.drawerId)!;
  drawer.send({ type: "word.choose", index: 0 });
  await board.waitFor("room.state", (m) => m.view.phase === "DRAWING");

  const sentAt = new Map<string, number>();
  const latencies: number[] = [];
  board.transport.onMessage((message) => {
    if (message.type !== "stroke.relay") return;
    const key = `${message.chunk.strokeId}:${message.chunk.seq}`;
    const at = sentAt.get(key);
    if (at !== undefined && Date.now() > warmupUntil) latencies.push(performance.now() - at);
    sentAt.delete(key);
  });

  const all = [board, ...phones];
  let baseline = 0;
  let measuring = false;
  let stroke = 0;
  let strokeId = "";
  let seq = 0;
  let x = 1000;
  let y = 1000;
  let tick = 0;
  while (Date.now() < stopAt) {
    if (!measuring && Date.now() >= warmupUntil) {
      measuring = true;
      baseline = all.reduce((sum, bot) => sum + bot.bytesIn, 0);
    }
    const points: number[] = [];
    for (let i = 0; i < POINTS_PER_CHUNK; i++) {
      x = (x + 97) % 32_000;
      y = (y + 53) % 18_000;
      points.push(x, y);
    }
    // Mismo largo que los ids reales (`newStrokeId`: 14 caracteres).
    if (seq === 0)
      strokeId = `${Date.now().toString(36)}${stroke.toString(36).padStart(6, "0")}`.slice(-14);
    sentAt.set(`${strokeId}:${seq}`, performance.now());
    drawer.send({
      type: "stroke.chunk",
      chunk: { strokeId, seq, tool: "pen", color: 1, size: 2, points: encodePoints(points) },
    });
    seq++;
    if (seq === CHUNK_HZ) {
      drawer.send({ type: "stroke.end", strokeId });
      stroke++;
      seq = 0;
    }
    // Cada adivinador manda un intento cada ~3 s, escalonados.
    const guesser = phones.filter((p) => p !== drawer)[tick % (PLAYERS - 1)]!;
    if (tick % 13 === 0) guesser.send({ type: "guess", text: `intento ${tick}` });
    tick++;
    await sleep(1000 / CHUNK_HZ);
  }
  const bytes = all.reduce((sum, bot) => sum + bot.bytesIn, 0) - baseline;
  const seconds = (stopAt - warmupUntil) / 1000;
  for (const bot of all) bot.transport.close();
  return { bytesPerSecond: bytes / seconds, latencies };
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] ?? NaN;
}

async function main() {
  const server = values.url
    ? null
    : createRealtimeServer({
        port: 0,
        host: "127.0.0.1",
        production: false,
        allowedOrigins: [],
        // Todas las salas salen de la misma IP: el freno de fuerza bruta no aplica acá.
        gateway: { rateLimit: { capacity: 120, refillPerSecond: 60, maxViolations: 200 } },
      });
  const url = values.url ?? `ws://127.0.0.1:${await server!.start()}`;
  console.info(`Carga: ${ROOMS} salas × ${PLAYERS + 1} conexiones durante ${SECONDS} s → ${url}`);

  const warmupUntil = Date.now() + 4_000;
  const stopAt = warmupUntil + SECONDS * 1000;
  const results = await Promise.all(
    Array.from({ length: ROOMS }, () => playRoom(url, stopAt, warmupUntil)),
  );
  await server?.stop();

  const rates = results.map((r) => r.bytesPerSecond);
  const latencies = results.flatMap((r) => r.latencies);
  const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB/s`;
  console.info(
    `Tráfico del servidor por sala: promedio ${kb(rates.reduce((a, b) => a + b, 0) / rates.length)}, máximo ${kb(Math.max(...rates))} (tope ${kb(BUDGET_BYTES_PER_SECOND)})`,
  );
  console.info(
    `Trazo → TV: p50 ${percentile(latencies, 50).toFixed(1)} ms, p95 ${percentile(latencies, 95).toFixed(1)} ms (${latencies.length} lotes)`,
  );
  const total = [...bytesByType.values()].reduce((a, b) => a + b, 0);
  const top = [...bytesByType].sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.info(
    `Por tipo (incluye el armado de las salas): ${top.map(([type, bytes]) => `${type} ${Math.round((bytes / total) * 100)}%`).join(", ")}`,
  );
  const over = rates.filter((rate) => rate > BUDGET_BYTES_PER_SECOND).length;
  if (over > 0) {
    console.error(`${over} sala(s) superan el presupuesto de tráfico`);
    process.exit(1);
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
