import type { KeyValueStore } from "../client/storage";

/** Preferencias de sonido de este dispositivo (la TV y cada celular tienen las suyas). */
export interface SoundSettings {
  muted: boolean;
  /** 0 a 1. */
  volume: number;
}

export const SOUND_STORAGE_KEY = "aura-flow:sound";

export const DEFAULT_SOUND: SoundSettings = { muted: false, volume: 0.7 };

export function readSoundSettings(store: KeyValueStore): SoundSettings {
  const raw = store.get(SOUND_STORAGE_KEY);
  if (!raw) return DEFAULT_SOUND;
  try {
    const data = JSON.parse(raw) as Partial<SoundSettings>;
    return {
      muted: typeof data.muted === "boolean" ? data.muted : DEFAULT_SOUND.muted,
      volume:
        typeof data.volume === "number" && Number.isFinite(data.volume)
          ? Math.min(1, Math.max(0, data.volume))
          : DEFAULT_SOUND.volume,
    };
  } catch {
    return DEFAULT_SOUND;
  }
}

export function writeSoundSettings(store: KeyValueStore, settings: SoundSettings): void {
  store.set(SOUND_STORAGE_KEY, JSON.stringify(settings));
}
