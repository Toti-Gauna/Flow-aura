import { z } from "zod";

/**
 * Protocolo de las salas con celulares de control ("sala"): la pantalla grande (TV o compu)
 * hospeda la partida y es la autoridad del juego; los celulares entran con el código y son
 * los controles. El servicio realtime solo reenvía:
 *
 * - `input`: de un celular a la pantalla (tirar el dado, comprar, responder…).
 * - `state`: de la pantalla a todos los celulares, o a uno solo (`to`) si es privado (su mano,
 *   sus opciones).
 *
 * El contenido de `data` es de cada juego: el relay no lo mira, solo limita tamaño y ritmo.
 * El último `state` (el público y el privado de cada quien) se guarda para quien se reconecta.
 */
export const SALA_PATH = "/sala";
export const SALA_MAX_PLAYERS = 8;
/** Tamaño máximo de un mensaje (el estado de un tablero entero entra cómodo). */
export const SALA_MAX_MESSAGE_BYTES = 32_768;
export const SALA_NAME_MAX = 16;
/** Mensajes por segundo de un celular. */
export const SALA_INPUTS_PER_SECOND = 40;
/** Mensajes por segundo de la pantalla. */
export const SALA_STATES_PER_SECOND = 120;

/** Colores de jugador, en orden de llegada. */
export const SALA_COLORS = [
  "#00ddb3",
  "#ff5c8a",
  "#ffc23d",
  "#7b5cff",
  "#3da9ff",
  "#ff7a3d",
  "#8ee04a",
  "#f25cff",
] as const;

const Code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}$/);
const Token = z.string().min(16).max(96);
const Id = z.string().min(1).max(32);
const Game = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[a-z0-9-]+$/);
const Name = z.string().trim().min(1).max(SALA_NAME_MAX);

const ClientMessage = z.discriminatedUnion("t", [
  /** La pantalla abre una sala (o vuelve a la suya con `resume`, por ejemplo al cambiar de juego). */
  z.object({
    t: z.literal("host"),
    game: Game,
    resume: z.object({ code: Code, token: Token }).optional(),
  }),
  z.object({ t: z.literal("join"), code: Code, name: Name, token: Token.optional() }),
  z.object({ t: z.literal("input"), data: z.unknown() }),
  z.object({ t: z.literal("state"), data: z.unknown(), to: Id.optional() }),
  z.object({ t: z.literal("kick"), id: Id }),
  /** Un celular se va; la pantalla, con `end`, cierra la sala. */
  z.object({ t: z.literal("leave") }),
  z.object({ t: z.literal("end") }),
]);
export type SalaClientMessage = z.infer<typeof ClientMessage>;

const PlayerSchema = z.object({
  id: Id,
  name: z.string(),
  color: z.string(),
  connected: z.boolean(),
});
export type SalaPlayer = z.infer<typeof PlayerSchema>;

const RoomSchema = z.object({
  code: z.string(),
  game: z.string(),
  players: z.array(PlayerSchema),
  /** La pantalla está conectada. */
  host: z.boolean(),
});
export type SalaRoom = z.infer<typeof RoomSchema>;

const ErrorReason = z.enum(["invalid", "not-found", "full", "name", "slow-down", "busy"]);
export type SalaError = z.infer<typeof ErrorReason>;

const ServerMessage = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("welcome"),
    code: z.string(),
    you: z.object({ id: Id, token: Token, host: z.boolean() }),
  }),
  z.object({ t: z.literal("room"), room: RoomSchema }),
  z.object({ t: z.literal("input"), from: Id, data: z.unknown() }),
  z.object({ t: z.literal("state"), scope: z.enum(["all", "you"]), data: z.unknown() }),
  z.object({ t: z.literal("error"), reason: ErrorReason }),
  /** La sala terminó (la cerró la pantalla, te sacaron o venció). */
  z.object({ t: z.literal("ended") }),
]);
export type SalaServerMessage = z.infer<typeof ServerMessage>;

function parse<T>(schema: z.ZodType<T>, raw: unknown): T | null {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  const result = schema.safeParse(value);
  return result.success ? result.data : null;
}

export const parseClientMessage = (raw: unknown) => parse(ClientMessage, raw);
export const parseServerMessage = (raw: unknown) => parse(ServerMessage, raw);
