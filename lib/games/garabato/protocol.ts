import { z } from "zod";

/**
 * Garabato: dibujar y adivinar online, cada persona en su dispositivo. Por turnos, una
 * persona elige una palabra y la dibuja; el resto la adivina escribiendo, y cuanto antes,
 * más puntos. El servidor manda: guarda la palabra, lleva el reloj, juzga los intentos y
 * reparte el dibujo. Los mensajes viajan por WebSocket (`<servicio>/garabato`) como JSON.
 */

export const GARABATO_PATH = "/garabato";
export const GARABATO_CODE = /^[A-HJ-NP-Z]{4}$/;
export const GARABATO_MAX_PLAYERS = 8;
export const GARABATO_MIN_PLAYERS = 2;
/** Tope de un mensaje (bytes): lo aplica el servidor WebSocket. */
export const GARABATO_MAX_MESSAGE_BYTES = 8192;

/** Coordenadas del dibujo: enteros de 0 a `GRID` en cada eje (la pizarra es 4:3). */
export const GRID = 10_000;
/** Puntos (pares x, y) por mensaje de trazo. */
export const MAX_POINTS_PER_MESSAGE = 128;
export const MAX_STROKES = 800;
export const MAX_POINTS_PER_TURN = 60_000;

export const COLORS = [
  "#f8fafc",
  "#0b1220",
  "#ef4444",
  "#f97316",
  "#facc15",
  "#22c55e",
  "#00ddb3",
  "#38bdf8",
  "#6366f1",
  "#d946ef",
  "#f472b6",
  "#92400e",
] as const;
/** Grosor del trazo, en milésimas del ancho de la pizarra. */
export const SIZES = [4, 10, 22, 44] as const;

export const ROUND_OPTIONS = [2, 3, 4, 5] as const;
export const DRAW_TIME_OPTIONS = [45, 60, 80, 100] as const;
export const LANGUAGES = ["es-AR", "en", "pt-BR"] as const;
export type GarabatoLanguage = (typeof LANGUAGES)[number];

export const SettingsSchema = z.object({
  rounds: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  /** Segundos para dibujar. */
  drawTime: z.union([z.literal(45), z.literal(60), z.literal(80), z.literal(100)]),
  language: z.enum(LANGUAGES),
  kids: z.boolean(),
});
export type GarabatoSettings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: GarabatoSettings = {
  rounds: 3,
  drawTime: 80,
  language: "es-AR",
  kids: false,
};

const Name = z.string().trim().min(1).max(16);
const Color = z.string().regex(/^#[0-9a-f]{6}$/i);
const Coordinate = z.number().int().min(0).max(GRID);

export const StrokeSchema = z.object({
  /** Identificador del trazo (lo elige quien dibuja): los mensajes con el mismo lo continúan. */
  id: z.number().int().min(0).max(1_000_000),
  color: z
    .number()
    .int()
    .min(0)
    .max(COLORS.length - 1),
  size: z
    .number()
    .int()
    .min(0)
    .max(SIZES.length - 1),
  /** x0, y0, x1, y1… */
  points: z
    .array(Coordinate)
    .min(2)
    .max(MAX_POINTS_PER_MESSAGE * 2)
    .refine((points) => points.length % 2 === 0),
});
export type StrokeMessage = z.infer<typeof StrokeSchema>;

export const ClientMessageSchema = z.discriminatedUnion("t", [
  z.object({ t: z.literal("create"), name: Name, color: Color, language: z.enum(LANGUAGES) }),
  z.object({
    t: z.literal("join"),
    code: z.string().regex(GARABATO_CODE),
    name: Name,
    color: Color,
    /** Para volver al mismo lugar después de un corte o una recarga. */
    token: z.string().max(64).optional(),
  }),
  z.object({ t: z.literal("settings"), settings: SettingsSchema }),
  z.object({ t: z.literal("start") }),
  z.object({ t: z.literal("pick"), index: z.number().int().min(0).max(2) }),
  z.object({ t: z.literal("stroke"), stroke: StrokeSchema }),
  z.object({ t: z.literal("undo") }),
  z.object({ t: z.literal("clear") }),
  z.object({ t: z.literal("guess"), text: z.string().trim().min(1).max(40) }),
  /** Otra partida con la misma gente (anfitrión, al final). */
  z.object({ t: z.literal("again") }),
  z.object({ t: z.literal("leave") }),
]);
export type GarabatoClientMessage = z.infer<typeof ClientMessageSchema>;

export const PhaseSchema = z.enum(["lobby", "choosing", "drawing", "reveal", "final"]);
export type GarabatoPhase = z.infer<typeof PhaseSchema>;

export const PlayerSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  score: z.number(),
  host: z.boolean(),
  connected: z.boolean(),
  /** Ya adivinó en este turno. */
  guessed: z.boolean(),
});
export type GarabatoPlayer = z.infer<typeof PlayerSchema>;

export const RoomViewSchema = z.object({
  code: z.string(),
  phase: PhaseSchema,
  players: z.array(PlayerSchema),
  settings: SettingsSchema,
  /** Ronda actual (desde 1) y turno dentro de la partida. */
  round: z.number(),
  drawerId: z.string().nullable(),
  /** Milisegundos que le quedan a la fase al enviar este mensaje (0 si no tiene reloj). */
  left: z.number(),
  /** La palabra a medias: cada letra, o `null` si sigue oculta. Los espacios van como " ". */
  mask: z.array(z.string().nullable()),
  /** En `reveal`: la palabra y lo que sumó cada persona en el turno. */
  word: z.string().nullable(),
  gains: z.array(z.object({ id: z.string(), points: z.number() })),
});
export type GarabatoRoomView = z.infer<typeof RoomViewSchema>;

export const ErrorReasonSchema = z.enum([
  "invalid",
  "not-found",
  "full",
  "name",
  "busy",
  "slow-down",
  "few-players",
]);
export type GarabatoError = z.infer<typeof ErrorReasonSchema>;

export const ChatKindSchema = z.enum([
  /** Un intento que no era. */
  "guess",
  /** Solo para quien lo escribió: estuvo cerca. */
  "near",
  /** Alguien adivinó (sin decir la palabra). */
  "correct",
  "joined",
  "left",
]);

export const ServerMessageSchema = z.discriminatedUnion("t", [
  z.object({ t: z.literal("welcome"), code: z.string(), you: z.string(), token: z.string() }),
  z.object({ t: z.literal("room"), room: RoomViewSchema }),
  /** Solo para quien dibuja: las palabras para elegir. */
  z.object({ t: z.literal("choices"), words: z.array(z.string()) }),
  /** Solo para quien dibuja y para quien ya adivinó: la palabra. */
  z.object({ t: z.literal("word"), text: z.string() }),
  z.object({ t: z.literal("stroke"), stroke: StrokeSchema }),
  z.object({ t: z.literal("undo") }),
  z.object({ t: z.literal("clear") }),
  /** El dibujo hasta ahora, para quien llega o vuelve. */
  z.object({ t: z.literal("board"), strokes: z.array(StrokeSchema) }),
  z.object({
    t: z.literal("chat"),
    kind: ChatKindSchema,
    from: z.string(),
    name: z.string(),
    text: z.string(),
  }),
  z.object({ t: z.literal("error"), reason: ErrorReasonSchema }),
]);
export type GarabatoServerMessage = z.infer<typeof ServerMessageSchema>;

export function parseClientMessage(raw: string): GarabatoClientMessage | null {
  try {
    const result = ClientMessageSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function parseServerMessage(raw: unknown): GarabatoServerMessage | null {
  try {
    const value: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
    const result = ServerMessageSchema.safeParse(value);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
