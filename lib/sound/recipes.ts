/**
 * Recetas de los sonidos de la interfaz. Todo se sintetiza con WebAudio (no hay archivos de
 * audio): cada sonido es una lista de voces cortas (un oscilador o ruido filtrado) con su
 * envolvente. Los tiempos van en segundos desde el disparo y las ganancias son relativas
 * al volumen maestro.
 */

export const SOUND_NAMES = [
  "tick",
  "select",
  "back",
  "open",
  "close",
  "success",
  "error",
  "coin",
  "whoosh",
  "intro",
] as const;

export type SoundName = (typeof SOUND_NAMES)[number];

export interface Voice {
  /** Forma de onda del oscilador, o `noise` (ruido blanco por un filtro pasa-banda). */
  wave: OscillatorType | "noise";
  /** Frecuencia inicial y final en Hz (del oscilador o del centro del filtro). */
  from: number;
  to?: number;
  /** Cuándo arranca, en segundos desde el disparo. */
  at?: number;
  /** Duración total de la voz, en segundos. */
  duration: number;
  /** Ganancia pico (0–1), antes del volumen maestro. */
  gain: number;
  /** Segundos hasta el pico (por defecto, un ataque casi instantáneo). */
  attack?: number;
  /** Ancho del pasa-banda del ruido (Q). */
  q?: number;
}

const C6 = 1046.5;
const E6 = 1318.5;
const G6 = 1568;

export const RECIPES: Record<SoundName, readonly Voice[]> = {
  // Foco que se mueve: un toque seco y agudo, casi un click de rueda.
  tick: [{ wave: "sine", from: 1900, to: 1400, duration: 0.035, gain: 0.22 }],
  // Elegir: dos notas que suben, cortas.
  select: [
    { wave: "sine", from: 660, to: 990, duration: 0.08, gain: 0.42 },
    { wave: "triangle", from: 1320, at: 0.025, duration: 0.07, gain: 0.16 },
  ],
  // Volver: la misma idea, hacia abajo.
  back: [{ wave: "sine", from: 540, to: 330, duration: 0.1, gain: 0.38 }],
  // Abrir un diálogo o un sheet: aire que sube.
  open: [
    { wave: "noise", from: 500, to: 2600, duration: 0.22, gain: 0.26, attack: 0.08, q: 1.2 },
    { wave: "sine", from: 300, to: 620, duration: 0.18, gain: 0.16, attack: 0.04 },
  ],
  // Cerrar: aire que baja.
  close: [
    { wave: "noise", from: 2400, to: 420, duration: 0.18, gain: 0.22, attack: 0.03, q: 1.2 },
    { wave: "sine", from: 600, to: 300, duration: 0.15, gain: 0.14, attack: 0.02 },
  ],
  // Logro, guardado, sesión iniciada: un acorde mayor arpegiado.
  success: [
    { wave: "sine", from: C6, duration: 0.16, gain: 0.34 },
    { wave: "sine", from: E6, at: 0.07, duration: 0.16, gain: 0.32 },
    { wave: "sine", from: G6, at: 0.14, duration: 0.3, gain: 0.34 },
    { wave: "triangle", from: G6 * 2, at: 0.14, duration: 0.22, gain: 0.08 },
  ],
  // Error: dos golpes graves.
  error: [
    { wave: "triangle", from: 220, to: 185, duration: 0.11, gain: 0.4 },
    { wave: "triangle", from: 196, to: 160, at: 0.13, duration: 0.14, gain: 0.4 },
  ],
  // Moneda (juegos, XP): dos notas brillantes, la segunda queda sonando.
  coin: [
    { wave: "square", from: 987.8, duration: 0.07, gain: 0.14 },
    { wave: "square", from: E6, at: 0.07, duration: 0.3, gain: 0.14 },
    { wave: "sine", from: E6 * 2, at: 0.07, duration: 0.24, gain: 0.1 },
  ],
  // Barrido de aire (transiciones grandes, cartas, cambio de pantalla).
  whoosh: [
    { wave: "noise", from: 320, to: 3200, duration: 0.36, gain: 0.34, attack: 0.16, q: 0.9 },
  ],
  // Firma de la intro: un grave que sube, aire y un acorde abierto que florece.
  intro: [
    { wave: "sine", from: 82.4, to: 164.8, duration: 1.5, gain: 0.5, attack: 0.5 },
    { wave: "noise", from: 300, to: 2800, duration: 0.9, gain: 0.14, attack: 0.5, q: 0.8 },
    { wave: "sine", from: 329.6, at: 0.45, duration: 1.25, gain: 0.22, attack: 0.25 },
    { wave: "sine", from: 493.9, at: 0.6, duration: 1.15, gain: 0.18, attack: 0.25 },
    { wave: "triangle", from: 659.3, at: 0.75, duration: 1.05, gain: 0.1, attack: 0.25 },
    { wave: "sine", from: 1318.5, at: 0.9, duration: 0.9, gain: 0.07, attack: 0.1 },
  ],
};

/** Duración total de un sonido, en segundos. */
export function soundDuration(name: SoundName): number {
  return Math.max(...RECIPES[name].map((voice) => (voice.at ?? 0) + voice.duration));
}
