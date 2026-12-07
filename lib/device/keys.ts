/**
 * Teclas del control remoto → acciones. Se mira primero `event.key` (estándar UI Events) y,
 * si el navegador del televisor no lo informa, el `keyCode` propio de cada plataforma
 * (Tizen: Back 10009; webOS: Back 461; media y colores compartidos 403–417).
 */

export type RemoteAction =
  | "back"
  | "play-pause"
  | "play"
  | "pause"
  | "stop"
  | "fast-forward"
  | "rewind"
  | "channel-up"
  | "channel-down"
  | "red"
  | "green"
  | "yellow"
  | "blue";

const BY_KEY: Record<string, RemoteAction> = {
  Escape: "back",
  Backspace: "back",
  GoBack: "back",
  BrowserBack: "back",
  MediaPlayPause: "play-pause",
  MediaPlay: "play",
  MediaPause: "pause",
  MediaStop: "stop",
  MediaFastForward: "fast-forward",
  MediaRewind: "rewind",
  ChannelUp: "channel-up",
  ChannelDown: "channel-down",
  PageUp: "channel-up",
  PageDown: "channel-down",
  ColorF0Red: "red",
  ColorF1Green: "green",
  ColorF2Yellow: "yellow",
  ColorF3Blue: "blue",
};

const BY_CODE: Record<number, RemoteAction> = {
  8: "back",
  27: "back",
  461: "back", // webOS
  10009: "back", // Tizen
  10252: "play-pause", // Tizen
  415: "play",
  19: "pause",
  413: "stop",
  417: "fast-forward",
  412: "rewind",
  427: "channel-up", // Tizen
  428: "channel-down", // Tizen
  33: "channel-up", // webOS (PageUp)
  34: "channel-down", // webOS (PageDown)
  403: "red",
  404: "green",
  405: "yellow",
  406: "blue",
};

export interface KeyLike {
  key?: string;
  keyCode?: number;
}

export function remoteAction(event: KeyLike): RemoteAction | null {
  if (event.key && event.key !== "Unidentified" && BY_KEY[event.key]) return BY_KEY[event.key]!;
  return (event.keyCode !== undefined && BY_CODE[event.keyCode]) || null;
}

/** Teclas que hay que registrar en Tizen para recibirlas (las flechas, Enter y Back vienen solas). */
export const TIZEN_KEYS = [
  "MediaPlayPause",
  "MediaPlay",
  "MediaPause",
  "MediaStop",
  "MediaFastForward",
  "MediaRewind",
  "ChannelUp",
  "ChannelDown",
  "ColorF0Red",
  "ColorF1Green",
  "ColorF2Yellow",
  "ColorF3Blue",
] as const;

/** Backspace solo es "Volver" fuera de un campo de texto. */
export function isTextInput(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
  return (
    target instanceof HTMLInputElement &&
    !["button", "checkbox", "radio", "range", "submit", "reset"].includes(target.type)
  );
}
