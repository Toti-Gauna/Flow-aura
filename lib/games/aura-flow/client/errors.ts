import type { Locale } from "@/lib/i18n/locales";

import { MIN_PLAYERS } from "../constants";
import type { ErrorCode } from "../protocol";
import type { ClientError } from "./session";

/**
 * Textos en inglés de los errores de la sala. El servidor manda el detalle en español (y se
 * muestra tal cual en español); en inglés alcanza con uno por código.
 */
const ENGLISH: Readonly<Record<ErrorCode, string>> = {
  invalid_message: "That message isn't valid.",
  rate_limited: "Too many messages. Slow down a little.",
  room_not_found: "There's no room with that code.",
  room_full: "The room is full.",
  invalid_token: "Your session expired: join again with the code.",
  not_in_room: "Join a room first.",
  already_in_room: "This connection is already in a room.",
  not_host: "Only the host can do that.",
  bad_phase: "That can't be done right now.",
  not_drawer: "It's not your turn to draw.",
  is_drawer: "Whoever draws can't do that.",
  not_enough_players: `You need at least ${MIN_PLAYERS} players.`,
  no_hints: "No hints left.",
  no_letters_left: "No letters left to reveal.",
  already_passed: "You already passed this round.",
  already_reported: "You already reported this round.",
  unknown_player: "Unknown player.",
  cannot_kick_self: "You can't remove yourself.",
  bad_choice: "That option isn't valid.",
  stroke_rejected: "Invalid stroke or the board is full.",
  guess_blocked: "That guess can't be shown.",
  bad_vote: "That vote isn't valid.",
  too_many_attempts: "Too many attempts: try again in a few minutes.",
};

/** El error de una acción en el idioma de la pantalla. */
export function gameErrorMessage(error: ClientError | null, locale: Locale): string | null {
  if (!error) return null;
  return locale === "en" ? ENGLISH[error.code] : error.message;
}
