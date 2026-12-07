import { afterEach, describe, expect, it } from "vitest";

import { AuraFlowClient } from "@/lib/games/aura-flow/client/session";
import { createMemoryStore } from "@/lib/games/aura-flow/client/storage";
import {
  createBroadcastHost,
  createBroadcastTransport,
  type BroadcastHost,
} from "@/lib/games/aura-flow/realtime/broadcast-transport";
import { createMemoryHub, type MemoryHub } from "@/lib/games/aura-flow/realtime/memory-transport";

/** Demo estática: la TV hospeda la sala y los celulares le hablan por `BroadcastChannel`. */

const until = async (check: () => boolean, ms = 2000) => {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > ms) throw new Error("Se agotó la espera");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

let hub: MemoryHub;
let host: BroadcastHost | null = null;
const clients: AuraFlowClient[] = [];

afterEach(() => {
  for (const client of clients.splice(0)) client.dispose();
  host?.dispose();
  host = null;
  hub.dispose();
});

function phone(code: string) {
  const client = new AuraFlowClient({
    transport: createBroadcastTransport(code),
    store: createMemoryStore(),
    intent: { kind: "player", code },
  });
  client.start();
  clients.push(client);
  return client;
}

describe("demo sin servidor", () => {
  it("los celulares de otras pestañas entran a la sala de la TV y juegan", async () => {
    hub = createMemoryHub();
    const tv = new AuraFlowClient({
      transport: hub.connect(),
      store: createMemoryStore(),
      intent: { kind: "board" },
    });
    tv.start();
    clients.push(tv);
    await until(() => tv.getState().code !== null);
    const code = tv.getState().code!;
    host = createBroadcastHost(hub.gateway, code);

    const ana = phone(code);
    const beto = phone(code);
    await until(() => ana.getState().stage === "entry" && beto.getState().stage === "entry");
    ana.join({ name: "Ana", color: 1 });
    beto.join({ name: "Beto", color: 2 });
    await until(() => tv.getState().view?.players.length === 2);

    ana.startGame();
    await until(() => beto.getState().view?.phase === "ROUND_INTRO");
    expect(tv.getState().view!.phase).toBe("ROUND_INTRO");
  });

  it("sin la TV abierta, el celular sigue buscando la sala", async () => {
    hub = createMemoryHub();
    const client = phone("ABCD");
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(client.getState().stage).toBe("connecting");
  });
});
