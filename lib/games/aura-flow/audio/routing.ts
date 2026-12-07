import type { CueName } from "./cues";
import type { ClientEvent } from "../client/session";

/**
 * Qué suena en cada pantalla. La TV es la banda sonora compartida; los celulares solo dan
 * feedback personal (a quien acertó o dibujó, a quien estuvo cerca, el tictac a quien
 * dibuja). Así ocho celulares no suenan a la vez en el mismo living.
 */

export type Listener =
  { kind: "board" } | { kind: "player"; playerId: string | null; drawerId: string | null };

export function cueForEvent(event: ClientEvent, listener: Listener): CueName | null {
  if (listener.kind === "board") {
    switch (event.type) {
      case "player.joined":
        return "join";
      case "guess.feed":
        return event.near ? "near" : null;
      case "guess.solved":
        return "correct";
      case "hint.revealed":
        return "hint";
      case "round.ended":
        return event.outcome === "unsolved" ? "timeout" : null;
      case "game.ended":
        return "victory";
      default:
        return null;
    }
  }
  const me = listener.playerId;
  if (me === null) return null;
  switch (event.type) {
    case "guess.feed":
      return event.near && event.playerId === me ? "near" : null;
    case "guess.solved":
      return event.playerId === me || listener.drawerId === me ? "correct" : null;
    case "round.ended":
      return event.outcome === "unsolved" && event.drawerId === me ? "timeout" : null;
    default:
      return null;
  }
}

/** Tictac de los últimos segundos: el último segundo suena distinto. */
export function tickCue(secondsLeft: number | null, previous: number | null): CueName | null {
  if (secondsLeft === null || previous === null || secondsLeft === previous) return null;
  if (secondsLeft > 10 || secondsLeft <= 0 || secondsLeft > previous) return null;
  return secondsLeft === 1 ? "tickFinal" : "tick";
}
