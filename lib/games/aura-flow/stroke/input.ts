/**
 * Filtro de entrada del pad. Rechazo de palma básico: un solo puntero a la vez, y si hay un
 * lápiz en juego se ignoran los toques de dedo (la mano apoyada) durante un rato. También se
 * descartan los contactos enormes, que en pantallas táctiles suelen ser la palma.
 */

export interface PointerSample {
  pointerType: string;
  button: number;
  /** Tamaño del contacto en px CSS (0 o 1 si el dispositivo no lo informa). */
  width: number;
  height: number;
  timeStamp: number;
}

export interface PadInputState {
  /** Ya hay un trazo en curso con otro puntero. */
  active: boolean;
  /** `timeStamp` del último evento de lápiz visto (−∞ si nunca). */
  penSeenAt: number;
}

/** Durante este tiempo después de usar el lápiz, el dedo no dibuja. */
export const PEN_PRIORITY_MS = 1500;
/** Lado (px CSS) a partir del cual un contacto táctil se considera palma. */
export const PALM_CONTACT_PX = 60;

export function acceptsPointer(sample: PointerSample, state: PadInputState): boolean {
  if (state.active) return false;
  if (sample.pointerType === "mouse") return sample.button === 0;
  if (sample.pointerType !== "touch") return true;
  if (sample.timeStamp - state.penSeenAt < PEN_PRIORITY_MS) return false;
  return Math.max(sample.width, sample.height) < PALM_CONTACT_PX;
}

/** Id corto y único para un trazo (el protocolo admite hasta 32 caracteres). */
export function newStrokeId(random: () => number = Math.random): string {
  const time = Date.now().toString(36);
  const noise = Math.floor(random() * 36 ** 6)
    .toString(36)
    .padStart(6, "0");
  return `${time}${noise}`;
}
