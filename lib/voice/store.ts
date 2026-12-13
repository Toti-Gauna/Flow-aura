import { useSyncExternalStore } from "react";

/**
 * Cuándo hace falta decir "Aura" antes de la orden: mientras hay un video sonando (así el
 * audio del programa no dispara comandos), siempre o nunca.
 */
export type WakeWordMode = "playing" | "always" | "never";

export interface VoicePrefs {
  /** La voz quedó prendida la última vez: se vuelve a prender al entrar. */
  enabled: boolean;
  wakeWord: WakeWordMode;
}

export const VOICE_PREFS_KEY = "flow-aura:voice:prefs";
export const DEFAULT_VOICE_PREFS: VoicePrefs = { enabled: false, wakeWord: "playing" };

const WAKE_MODES: readonly WakeWordMode[] = ["playing", "always", "never"];

let prefs: VoicePrefs | null = null;
const listeners = new Set<() => void>();

function readPrefs(): VoicePrefs {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(VOICE_PREFS_KEY) ?? "null");
    if (!parsed || typeof parsed !== "object") return DEFAULT_VOICE_PREFS;
    const { enabled, wakeWord } = parsed as Partial<VoicePrefs>;
    return {
      enabled: enabled === true,
      wakeWord: WAKE_MODES.find((mode) => mode === wakeWord) ?? DEFAULT_VOICE_PREFS.wakeWord,
    };
  } catch {
    return DEFAULT_VOICE_PREFS;
  }
}

/** Preferencias de la voz en este dispositivo. */
export function loadVoicePrefs(): VoicePrefs {
  if (typeof window === "undefined") return DEFAULT_VOICE_PREFS;
  prefs ??= readPrefs();
  return prefs;
}

export function saveVoicePrefs(patch: Partial<VoicePrefs>): VoicePrefs {
  const next = { ...loadVoicePrefs(), ...patch };
  prefs = next;
  try {
    window.localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify(next));
  } catch {
    // Sin almacenamiento: duran hasta recargar.
  }
  listeners.forEach((listener) => listener());
  return next;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useVoicePrefs(): VoicePrefs {
  return useSyncExternalStore(subscribe, loadVoicePrefs, () => DEFAULT_VOICE_PREFS);
}

/** ¿Hay que decir "Aura" antes de la orden? `playing`: hay un video sonando ahora. */
export function requiresWakeWord(mode: WakeWordMode, playing: boolean): boolean {
  return mode === "always" || (mode === "playing" && playing);
}

/** Solo para los tests: olvida lo leído. */
export function resetVoicePrefsCache(): void {
  prefs = null;
}
