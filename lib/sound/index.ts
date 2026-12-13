import { createSoundEngine, type PlayOptions, type SoundEngine } from "./engine";
import type { SoundName } from "./recipes";

export { createSoundEngine, DEFAULT_SOUND_VOLUME, SOUND_STORAGE_KEY } from "./engine";
export type { PlayOptions, SoundEngine, SoundEngineOptions } from "./engine";
export { RECIPES, SOUND_NAMES, soundDuration } from "./recipes";
export type { SoundName, Voice } from "./recipes";

/** Sonidos que sí pueden sonar con un video reproduciéndose con audio (los ticks del player). */
const OVER_VIDEO: ReadonlySet<SoundName> = new Set(["tick", "select", "back"]);

/** ¿Hay un video sonando? (los tráilers del hero van silenciados: no cuentan). */
function videoWithAudioPlaying(): boolean {
  for (const video of document.querySelectorAll("video")) {
    if (!video.paused && !video.ended && !video.muted && video.volume > 0 && video.readyState > 2) {
      return true;
    }
  }
  return false;
}

/**
 * Con un video sonando, la interfaz no le habla encima: solo quedan los ticks de los
 * controles del player, y más bajos.
 */
export function mediaGate(name: SoundName): number {
  if (!videoWithAudioPlaying()) return 1;
  return OVER_VIDEO.has(name) ? 0.5 : 0;
}

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

let engine: SoundEngine | null = null;

/** El motor de la app (uno por pestaña). En el servidor no hay: devuelve `null`. */
export function soundEngine(): SoundEngine | null {
  if (typeof window === "undefined") return null;
  if (engine) return engine;
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  engine = createSoundEngine({
    createContext: () => {
      const Context = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
      if (!Context) throw new Error("Sin WebAudio");
      return new Context({ latencyHint: "interactive" });
    },
    storage,
    gate: mediaGate,
  });
  return engine;
}

/** Solo tests: reemplaza (o suelta) el motor de la app. */
export function setSoundEngine(next: SoundEngine | null): void {
  engine = next;
}

/**
 * Reproduce un sonido de la interfaz: `tick | select | back | open | close | success | error
 * | coin | whoosh | intro`. Se puede llamar desde cualquier lado (también desde los juegos):
 * si los sonidos están silenciados, todavía no hubo un gesto del usuario o hay un video
 * sonando, no hace nada. Devuelve si sonó.
 */
export function playSound(name: SoundName, options?: PlayOptions): boolean {
  return soundEngine()?.play(name, options) ?? false;
}

/** Desde un gesto del usuario (click, tecla): habilita el audio. Lo llama `SoundProvider`. */
export function unlockSound(): void {
  soundEngine()?.unlock();
}

export function isSoundMuted(): boolean {
  return soundEngine()?.muted ?? false;
}

export function setSoundMuted(muted: boolean): void {
  soundEngine()?.setMuted(muted);
}

export function subscribeSound(listener: () => void): () => void {
  return soundEngine()?.subscribe(listener) ?? (() => {});
}
