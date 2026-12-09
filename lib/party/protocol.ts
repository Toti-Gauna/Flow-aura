import { z } from "zod";

/**
 * Watch Party: ver lo mismo a la vez desde varios dispositivos. El anfitrión manda: su player
 * publica el estado (qué, dónde, si está en pausa) y los invitados lo siguen. Todos ven quién
 * está y pueden mandar reacciones. El relay no guarda nada: reenvía y lleva la presencia.
 */

/** Códigos de 6 dígitos (se tipean con el control de la TV). */
export const PARTY_CODE_LENGTH = 6;
export const PARTY_CODE = /^\d{6}$/;
export const PARTY_MAX_MEMBERS = 12;
/** Reacciones por segundo por persona (las de más se descartan). */
export const REACTIONS_PER_SECOND = 4;
/** El anfitrión publica el estado al menos cada tanto (y en cada play, pausa o salto). */
export const STATE_HEARTBEAT_MS = 4000;
/** Diferencia con el anfitrión a partir de la que el invitado salta (segundos). */
export const DRIFT_TOLERANCE_S = 1.5;

export const REACTIONS = ["risa", "sorpresa", "amor", "fuego", "aplauso", "miedo"] as const;
export type ReactionKind = (typeof REACTIONS)[number];

export const MemberSchema = z.object({
  id: z.string().min(4).max(40),
  name: z.string().min(1).max(24),
  /** Color del aura (hex). */
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  host: z.boolean(),
});
export type PartyMember = z.infer<typeof MemberSchema>;

export const PlaybackSchema = z.object({
  /** Título. */
  slug: z.string().min(1).max(120),
  name: z.string().min(1).max(160),
  /** Episodio `TxE` (vacío en películas). */
  part: z.string().max(20),
  /** Segundos. */
  position: z.number().min(0).max(86_400),
  playing: z.boolean(),
});
export type PlaybackState = z.infer<typeof PlaybackSchema>;

export const ClientMessageSchema = z.discriminatedUnion("t", [
  z.object({ t: z.literal("join"), code: z.string().regex(PARTY_CODE), member: MemberSchema }),
  z.object({ t: z.literal("state"), state: PlaybackSchema }),
  z.object({ t: z.literal("react"), kind: z.enum(REACTIONS) }),
  z.object({ t: z.literal("leave") }),
]);
export type PartyClientMessage = z.infer<typeof ClientMessageSchema>;

export const PartyErrorSchema = z.enum(["not-found", "full", "taken", "invalid", "slow-down"]);
export type PartyError = z.infer<typeof PartyErrorSchema>;

export const ServerMessageSchema = z.discriminatedUnion("t", [
  z.object({ t: z.literal("presence"), members: z.array(MemberSchema).max(PARTY_MAX_MEMBERS) }),
  z.object({ t: z.literal("state"), state: PlaybackSchema }),
  z.object({ t: z.literal("react"), from: z.string(), kind: z.enum(REACTIONS) }),
  z.object({ t: z.literal("error"), reason: PartyErrorSchema }),
  /** El anfitrión se fue: la sala terminó. */
  z.object({ t: z.literal("ended") }),
]);
export type PartyServerMessage = z.infer<typeof ServerMessageSchema>;

export function parseClientMessage(raw: string): PartyClientMessage | null {
  try {
    const result = ClientMessageSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function parseServerMessage(raw: unknown): PartyServerMessage | null {
  try {
    const value = typeof raw === "string" ? JSON.parse(raw) : raw;
    const result = ServerMessageSchema.safeParse(value);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** Código nuevo (6 dígitos, sin ceros adelante para que se lea bien). */
export function newPartyCode(random: () => number = Math.random): string {
  return String(100_000 + Math.floor(random() * 900_000));
}

/**
 * Posición del anfitrión ahora, a partir del último estado que llegó (`receivedAt`, reloj de
 * quien lo recibió): si estaba reproduciendo, avanzó lo que pasó desde entonces.
 */
export function expectedPosition(state: PlaybackState, receivedAt: number, now: number): number {
  return state.playing ? state.position + Math.max(0, now - receivedAt) / 1000 : state.position;
}
