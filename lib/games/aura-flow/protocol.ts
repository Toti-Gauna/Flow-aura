import { z } from "zod";

import {
  CANVAS_MAX,
  DRAW_SECONDS,
  EXTRA_SECONDS_MAX,
  MAX_GUESS_LENGTH,
  MAX_PLAYERS,
  MAX_POINTS_PER_CHUNK,
  PALETTE_SIZE,
  ROUNDS_LIMITS,
} from "./constants";

/**
 * Contrato de mensajes de Aura Flow. Se comparte entre la TV, los celulares,
 * el motor de salas y el servicio realtime. Todo mensaje entrante se valida acá.
 */

// ── Primitivas ──────────────────────────────────────────────────────────────

/** 4 letras del alfabeto sin I ni O. Acepta minúsculas y espacios alrededor. */
export const RoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NP-Z]{4}$/, "Código de sala inválido");

export const IdSchema = z.string().min(1).max(64);
export const ColorIndexSchema = z
  .number()
  .int()
  .min(0)
  .max(PALETTE_SIZE - 1);
export const DifficultySchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export const GameModeSchema = z.enum(["classic", "lightning", "marathon"]);
export const LanguageSchema = z.enum(["es-AR", "en", "pt-BR"]);
export const PhaseSchema = z.enum([
  "LOBBY",
  "ROUND_INTRO",
  "CHOOSING",
  "DRAWING",
  "REVEAL",
  "RESULTS",
]);
export const RoundOutcomeSchema = z.enum(["solved", "unsolved", "voided"]);

export const SettingsSchema = z.object({
  mode: GameModeSchema,
  /** null = automático (2 por jugador, mínimo 6). Ignorado en maratón. */
  rounds: z.number().int().min(ROUNDS_LIMITS.min).max(ROUNDS_LIMITS.max).nullable(),
  drawSeconds: z.number().int().min(DRAW_SECONDS.min).max(DRAW_SECONDS.max),
  extraSeconds: z.number().int().min(0).max(EXTRA_SECONDS_MAX),
  language: LanguageSchema,
  kidsMode: z.boolean(),
});
export const SettingsPatchSchema = SettingsSchema.partial();

export const WordSchema = z.object({
  id: z.string(),
  text: z.string(),
  category: z.string(),
  difficulty: DifficultySchema,
});

export const StrokeToolSchema = z.enum(["pen", "eraser"]);
export const BrushSizeSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

/**
 * Lote de puntos de un trazo en el lienzo lógico 0…CANVAS_MAX, codificado con deltas
 * (`stroke/codec.ts`): [x0, y0, dx1, dy1, …]. El servidor lo decodifica y descarta el lote
 * si algún punto queda fuera del lienzo.
 */
export const StrokeChunkSchema = z.object({
  strokeId: z.string().min(1).max(32),
  seq: z.number().int().min(0).max(100_000),
  tool: StrokeToolSchema,
  color: ColorIndexSchema,
  size: BrushSizeSchema,
  points: z
    .array(z.number().int().min(-CANVAS_MAX).max(CANVAS_MAX))
    .min(2)
    .max(MAX_POINTS_PER_CHUNK * 2)
    .refine((points) => points.length % 2 === 0, "Los puntos van de a pares (x, y)"),
});

/** Trazo completo dentro de un checkpoint. `points` también va con deltas (todo el trazo). */
export const StrokeSchema = z.object({
  strokeId: z.string(),
  tool: StrokeToolSchema,
  color: ColorIndexSchema,
  size: BrushSizeSchema,
  points: z.array(z.number().int()),
  ended: z.boolean(),
});

/**
 * Por qué se envía el estado completo del tablero. Quien dibuja aplica localmente sus
 * propios `undo` y `clear`, así que solo necesita los `reset` (palabra pasada, ronda nueva)
 * y el `sync` al entrar o reconectarse.
 */
export const CheckpointReasonSchema = z.enum(["sync", "undo", "clear", "reset"]);

// ── Cliente → servidor ──────────────────────────────────────────────────────

const empty = <T extends string>(type: T) => z.object({ type: z.literal(type) });

export const ClientMessageSchema = z.discriminatedUnion("type", [
  // Antes de entrar a una sala
  z.object({ type: z.literal("ping"), t: z.number() }),
  z.object({ type: z.literal("room.create"), settings: SettingsPatchSchema.optional() }),
  /** La TV vuelve a su sala (recarga o caída) con el token que recibió al crearla. */
  z.object({
    type: z.literal("board.attach"),
    code: RoomCodeSchema,
    token: z.string().min(16).max(128),
  }),
  z.object({
    type: z.literal("join"),
    code: RoomCodeSchema,
    name: z.string().max(64),
    color: ColorIndexSchema,
  }),
  z.object({ type: z.literal("resume"), code: RoomCodeSchema, token: z.string().min(16).max(128) }),
  // Dentro de una sala
  z.object({
    type: z.literal("profile.update"),
    name: z.string().max(64).optional(),
    color: ColorIndexSchema.optional(),
  }),
  z.object({ type: z.literal("settings.update"), settings: SettingsPatchSchema }),
  empty("game.start"),
  z.object({ type: z.literal("word.choose"), index: z.number().int().min(0).max(2) }),
  empty("word.pass"),
  z.object({ type: z.literal("guess"), text: z.string().trim().min(1).max(MAX_GUESS_LENGTH) }),
  empty("hint.use"),
  empty("cheat.report"),
  z.object({ type: z.literal("player.kick"), playerId: IdSchema }),
  empty("leave"),
  z.object({ type: z.literal("stroke.chunk"), chunk: StrokeChunkSchema }),
  z.object({ type: z.literal("stroke.end"), strokeId: z.string().min(1).max(32) }),
  empty("stroke.undo"),
  empty("board.clear"),
  // Resultados
  z.object({ type: z.literal("drawing.vote"), round: z.number().int().min(0).max(10_000) }),
  z.object({ type: z.literal("drawing.get"), round: z.number().int().min(0).max(10_000) }),
]);

// ── Vistas (estado redactado según quién mira) ──────────────────────────────

export const PlayerViewSchema = z.object({
  id: IdSchema,
  name: z.string(),
  color: ColorIndexSchema,
  connected: z.boolean(),
  isHost: z.boolean(),
  timesDrawn: z.number().int().min(0),
});

export const RoundViewSchema = z.object({
  index: z.number().int().min(0),
  drawerId: IdSchema,
  category: z.string().nullable(),
  difficulty: DifficultySchema.nullable(),
  /** Guiones con las letras reveladas por pistas (`_ _ e _`). Nunca la palabra en DRAWING. */
  mask: z.string().nullable(),
  /** Solo para quien dibuja durante DRAWING, y para todos en REVEAL. */
  word: z.string().nullable(),
  /** Solo para quien dibuja durante CHOOSING. */
  options: z.array(WordSchema).nullable(),
  hintsUsed: z.number().int().min(0),
  passed: z.boolean(),
  solvedBy: IdSchema.nullable(),
  outcome: RoundOutcomeSchema.nullable(),
  points: z.number().int().min(0),
  cheatReports: z.number().int().min(0),
});

export const TeamViewSchema = z.object({
  aura: z.number().int().min(0),
  maxAura: z.number().int().min(0),
  sparks: z.number().int().min(0),
  hintsLeft: z.number().int().min(0),
  combo: z.number().int().min(0),
  bestCombo: z.number().int().min(0),
  solvedCount: z.number().int().min(0),
  playedCount: z.number().int().min(0),
  /** null en maratón (no hay estrellas). */
  stars: z.number().int().min(0).max(3).nullable(),
});

/** Resumen de una ronda jugada (resultados, votación y timelapse). */
export const RoundRecordSchema = z.object({
  index: z.number().int().min(0),
  drawerId: IdSchema,
  word: z.string(),
  category: z.string(),
  difficulty: DifficultySchema,
  outcome: RoundOutcomeSchema,
  solvedBy: IdSchema.nullable(),
  /** Cuánto tardó el equipo en acertar (ms), o null si no se resolvió. */
  solveMs: z.number().int().min(0).nullable(),
  points: z.number().int().min(0),
  hintsUsed: z.number().int().min(0),
  passed: z.boolean(),
});

export const GameResultSchema = z.object({
  mode: GameModeSchema,
  aura: z.number().int().min(0),
  maxAura: z.number().int().min(0),
  stars: z.number().int().min(0).max(3).nullable(),
  solvedCount: z.number().int().min(0),
  playedCount: z.number().int().min(0),
  bestCombo: z.number().int().min(0),
  roundsPlayed: z.number().int().min(0),
  rounds: z.array(RoundRecordSchema),
});

export const VoteTallySchema = z.object({
  round: z.number().int().min(0),
  count: z.number().int().min(0),
});

export const RoomViewSchema = z.object({
  code: z.string(),
  phase: PhaseSchema,
  /** Momento (reloj del servidor, ms) en que termina la fase actual. */
  phaseEndsAt: z.number().nullable(),
  /** Reloj del servidor al generar la vista, para corregir el desfase del cliente. */
  serverNow: z.number(),
  settings: SettingsSchema,
  hostId: IdSchema.nullable(),
  you: IdSchema.nullable(),
  role: z.enum(["board", "drawer", "guesser"]),
  players: z.array(PlayerViewSchema).max(MAX_PLAYERS),
  round: RoundViewSchema.nullable(),
  team: TeamViewSchema,
  roundsPlayed: z.number().int().min(0),
  totalRounds: z.number().int().min(0).nullable(),
  result: GameResultSchema.nullable(),
  /** Votos del mejor dibujo (solo en RESULTS). */
  votes: z.array(VoteTallySchema),
  yourVote: z.number().int().min(0).nullable(),
});

// ── Servidor → cliente ──────────────────────────────────────────────────────

export const ErrorCodeSchema = z.enum([
  "invalid_message",
  "rate_limited",
  "room_not_found",
  "room_full",
  "invalid_token",
  "not_in_room",
  "already_in_room",
  "not_host",
  "bad_phase",
  "not_drawer",
  "is_drawer",
  "not_enough_players",
  "no_hints",
  "no_letters_left",
  "already_passed",
  "already_reported",
  "unknown_player",
  "cannot_kick_self",
  "bad_choice",
  "stroke_rejected",
  "guess_blocked",
  "bad_vote",
  "too_many_attempts",
]);

/** Eventos de juego: disparan animaciones; el estado completo llega en `room.state`. */
export const GameEventMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("player.joined"), playerId: IdSchema }),
  z.object({ type: z.literal("player.left"), playerId: IdSchema, kicked: z.boolean() }),
  z.object({ type: z.literal("kicked") }),
  z.object({
    type: z.literal("guess.feed"),
    playerId: IdSchema,
    text: z.string(),
    near: z.boolean(),
  }),
  z.object({
    type: z.literal("guess.solved"),
    playerId: IdSchema,
    word: z.string(),
    points: z.number().int().min(0),
  }),
  z.object({
    type: z.literal("hint.revealed"),
    mask: z.string(),
    hintsLeft: z.number().int().min(0),
  }),
  z.object({ type: z.literal("word.passed") }),
  z.object({
    type: z.literal("cheat.reported"),
    count: z.number().int().min(0),
    needed: z.number().int().min(1),
  }),
  z.object({
    type: z.literal("round.ended"),
    outcome: RoundOutcomeSchema,
    word: z.string().nullable(),
    points: z.number().int().min(0),
    drawerId: IdSchema,
    solvedBy: IdSchema.nullable(),
  }),
  z.object({
    type: z.literal("round.restarted"),
    reason: z.enum(["drawer_left", "drawer_disconnected"]),
  }),
  z.object({ type: z.literal("game.ended"), result: GameResultSchema }),
  z.object({ type: z.literal("game.aborted"), reason: z.literal("not_enough_players") }),
]);

export const ServerMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("welcome"),
    role: z.enum(["board", "player"]),
    code: z.string(),
    playerId: IdSchema.nullable(),
    /** Token de reconexión: del jugador, o de la pantalla anfitriona. */
    token: z.string(),
  }),
  z.object({ type: z.literal("pong"), t: z.number(), serverNow: z.number() }),
  z.object({ type: z.literal("error"), code: ErrorCodeSchema, message: z.string() }),
  z.object({ type: z.literal("room.state"), view: RoomViewSchema }),
  z.object({ type: z.literal("room.closed"), reason: z.enum(["idle", "shutdown"]) }),
  // Sin `drawerId`: la vista ya dice quién dibuja, y este mensaje viaja 30 veces por segundo.
  z.object({ type: z.literal("stroke.relay"), chunk: StrokeChunkSchema }),
  z.object({ type: z.literal("stroke.ended"), strokeId: z.string() }),
  z.object({
    type: z.literal("board.checkpoint"),
    reason: CheckpointReasonSchema,
    strokes: z.array(StrokeSchema),
  }),
  /** Dibujo final de una ronda, a pedido (timelapse, votación, galería). */
  z.object({
    type: z.literal("drawing"),
    round: z.number().int().min(0),
    strokes: z.array(StrokeSchema),
  }),
  ...GameEventMessageSchema.options,
]);

// ── Tipos ───────────────────────────────────────────────────────────────────

export type GameMode = z.infer<typeof GameModeSchema>;
export type Language = z.infer<typeof LanguageSchema>;
export type Phase = z.infer<typeof PhaseSchema>;
export type RoundOutcome = z.infer<typeof RoundOutcomeSchema>;
export type Settings = z.infer<typeof SettingsSchema>;
export type SettingsPatch = z.infer<typeof SettingsPatchSchema>;
export type StrokeChunk = z.infer<typeof StrokeChunkSchema>;
export type Stroke = z.infer<typeof StrokeSchema>;
export type CheckpointReason = z.infer<typeof CheckpointReasonSchema>;
export type ClientMessage = z.infer<typeof ClientMessageSchema>;
export type ServerMessage = z.infer<typeof ServerMessageSchema>;
export type GameEventMessage = z.infer<typeof GameEventMessageSchema>;
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;
export type RoomView = z.infer<typeof RoomViewSchema>;
export type RoundView = z.infer<typeof RoundViewSchema>;
export type TeamView = z.infer<typeof TeamViewSchema>;
export type GameResult = z.infer<typeof GameResultSchema>;
export type PlayerView = z.infer<typeof PlayerViewSchema>;
export type RoundRecord = z.infer<typeof RoundRecordSchema>;
export type VoteTally = z.infer<typeof VoteTallySchema>;
