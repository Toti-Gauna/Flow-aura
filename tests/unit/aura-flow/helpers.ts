import { expect } from "vitest";

import type { ClientMessage, RoomView, ServerMessage } from "@/lib/games/aura-flow/protocol";
import type { RealtimeTransport } from "@/lib/games/aura-flow/realtime/transport";

/** Reloj manual: los timers solo corren cuando el test avanza el tiempo. */
export class ManualClock {
  now = 1_000_000;
  private timers = new Map<number, { at: number; callback: () => void }>();
  private nextId = 1;

  setTimer = (callback: () => void, ms: number) => {
    const id = this.nextId++;
    this.timers.set(id, { at: this.now + ms, callback });
    return id;
  };

  clearTimer = (handle: unknown) => {
    this.timers.delete(handle as number);
  };

  /** Avanza el reloj ejecutando en orden los timers que vencen. */
  async advance(ms: number): Promise<void> {
    const target = this.now + ms;
    for (;;) {
      const due = [...this.timers.entries()]
        .filter(([, t]) => t.at <= target)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      const [id, timer] = due;
      this.timers.delete(id);
      this.now = Math.max(this.now, timer.at);
      timer.callback();
      await flush();
    }
    this.now = target;
    await flush();
  }
}

/** Vacía la cola de microtareas (los transportes en memoria entregan de forma asíncrona). */
export async function flush(rounds = 20): Promise<void> {
  for (let i = 0; i < rounds; i++) await Promise.resolve();
}

/** Cliente de prueba: registra todo lo que recibe y expone atajos de lectura. */
export class TestClient {
  readonly inbox: ServerMessage[] = [];

  constructor(readonly transport: RealtimeTransport) {
    transport.onMessage((message) => this.inbox.push(message));
    transport.connect();
  }

  send(message: ClientMessage): void {
    expect(this.transport.send(message), `no se pudo enviar ${message.type}`).toBe(true);
  }

  all<T extends ServerMessage["type"]>(type: T): Extract<ServerMessage, { type: T }>[] {
    return this.inbox.filter((m): m is Extract<ServerMessage, { type: T }> => m.type === type);
  }

  last<T extends ServerMessage["type"]>(type: T): Extract<ServerMessage, { type: T }> | undefined {
    return this.all(type).at(-1);
  }

  get view(): RoomView {
    const state = this.last("room.state");
    expect(state, "todavía no llegó room.state").toBeDefined();
    return state!.view;
  }

  get errors(): string[] {
    return this.all("error").map((e) => e.code);
  }
}
