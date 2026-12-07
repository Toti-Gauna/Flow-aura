/** Constantes de Aura Flow compartidas por clientes, motor de salas y servicio realtime. */

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

/** Lienzo lógico 16:9 normalizado: cada coordenada va de 0 a CANVAS_MAX. */
export const CANVAS_MAX = 32767;
export const PALETTE_SIZE = 8;
export const BRUSH_SIZES = [1, 2, 3] as const;
export const MAX_POINTS_PER_CHUNK = 256;
export const MAX_POINTS_PER_STROKE = 20_000;
export const MAX_STROKES_PER_ROUND = 2_000;

/** Códigos de sala: 4 letras sin caracteres ambiguos (sin I ni O). */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const ROOM_CODE_LENGTH = 4;

export const MAX_NAME_LENGTH = 16;
export const MAX_GUESS_LENGTH = 120;
/** Ritmo máximo de intentos por jugador (ráfaga y sostenido). */
export const GUESSES_PER_SECOND = 3;
export const MAX_MESSAGE_BYTES = 16 * 1024;

export const HINTS_PER_GAME = 3;
export const SPARKS_PER_GAME = 3;
export const MIN_AUTO_ROUNDS = 6;
export const ROUNDS_PER_PLAYER = 2;

export const DRAW_SECONDS = { min: 45, max: 120, default: 75, lightning: 40 } as const;
export const EXTRA_SECONDS_MAX = 30;
export const ROUNDS_LIMITS = { min: 2, max: 30 } as const;

export interface Timings {
  roundIntroMs: number;
  choosingMs: number;
  revealMs: number;
  drawerGraceMs: number;
}

export const DEFAULT_TIMINGS: Timings = {
  roundIntroMs: 3_000,
  choosingMs: 8_000,
  revealMs: 5_000,
  drawerGraceMs: 10_000,
};

/** Dibujos finales que guarda una sala para resultados, votación y timelapse. */
export const MAX_SAVED_DRAWINGS = 40;

/** Intervalo del checkpoint periódico del tablero durante el dibujo. */
export const CHECKPOINT_INTERVAL_MS = 5_000;
/** Una sala sin actividad durante este tiempo se cierra. */
export const ROOM_IDLE_MS = 4 * 60 * 60 * 1000;

/** Puerto por defecto del servicio realtime (`pnpm dev:realtime`). */
export const REALTIME_DEFAULT_PORT = 4001;
