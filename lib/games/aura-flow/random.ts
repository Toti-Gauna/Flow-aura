import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from "./constants";

/**
 * Aleatoriedad del juego.
 * - Determinista (mulberry32) para la máquina de estados: misma semilla, misma partida.
 * - Criptográfica (Web Crypto) para ids, tokens y códigos de sala. Funciona en Node 20+
 *   y en navegadores, incluso fuera de contextos seguros (a diferencia de randomUUID).
 */

export type Seed = number;

/** Avanza el generador: devuelve un número en [0, 1) y la próxima semilla. */
export function nextRandom(seed: Seed): [value: number, next: Seed] {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

/** Entero en [0, maxExclusive). */
export function randomInt(seed: Seed, maxExclusive: number): [value: number, next: Seed] {
  const [value, next] = nextRandom(seed);
  return [Math.floor(value * maxExclusive), next];
}

function secureBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

export function secureSeed(): Seed {
  const [a = 0, b = 0, c = 0, d = 0] = secureBytes(4);
  return ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;
}

/** Identificador corto (16 caracteres hex). */
export function secureId(): string {
  return toHex(secureBytes(8));
}

/** Token opaco de sesión (48 caracteres hex, 192 bits). */
export function secureToken(): string {
  return toHex(secureBytes(24));
}

/** Código de sala uniforme sobre el alfabeto sin ambigüedades (muestreo por rechazo). */
export function secureRoomCode(): string {
  const size = ROOM_CODE_ALPHABET.length;
  const limit = 256 - (256 % size);
  let code = "";
  while (code.length < ROOM_CODE_LENGTH) {
    for (const byte of secureBytes(ROOM_CODE_LENGTH * 2)) {
      if (byte < limit && code.length < ROOM_CODE_LENGTH) code += ROOM_CODE_ALPHABET[byte % size];
    }
  }
  return code;
}
