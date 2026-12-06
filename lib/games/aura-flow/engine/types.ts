import type { Timings } from "../constants";
import type { ServerMessage } from "../protocol";
import type { Seed } from "../random";
import type { Word } from "../words";

/** Una conexión de cliente, independiente del transporte (WebSocket real o memoria). */
export interface Connection {
  readonly id: string;
  send(message: ServerMessage): void;
  close(code?: number, reason?: string): void;
}

export type TimerHandle = unknown;

/** Dependencias inyectables: reloj, timers y aleatoriedad. Permite tests deterministas. */
export interface EngineDeps {
  now(): number;
  setTimer(callback: () => void, ms: number): TimerHandle;
  clearTimer(handle: TimerHandle): void;
  words: readonly Word[];
  timings: Timings;
  checkpointIntervalMs: number;
  newSeed(): Seed;
  newId(): string;
  newToken(): string;
  newRoomCode(): string;
}

/** Códigos de cierre propios (rango 4000–4999 reservado para aplicaciones). */
export const CloseCode = {
  replaced: 4000,
  kicked: 4001,
  left: 4002,
  roomClosed: 4003,
  abuse: 4008,
} as const;
