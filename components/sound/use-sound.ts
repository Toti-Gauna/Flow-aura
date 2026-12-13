"use client";

import { useCallback, useSyncExternalStore } from "react";

import {
  isSoundMuted,
  playSound,
  type PlayOptions,
  setSoundMuted,
  type SoundName,
  subscribeSound,
  unlockSound,
} from "@/lib/sound";

const serverMuted = () => false;

/** ¿Están silenciados los sonidos de la interfaz? (se actualiza al cambiar la preferencia). */
export function useSoundMuted(): boolean {
  return useSyncExternalStore(subscribeSound, isSoundMuted, serverMuted);
}

/**
 * Sonidos de la interfaz desde un componente: `play("coin")`, y la preferencia de silencio
 * (`flow-aura:sound`). Fuera de React alcanza con `playSound` de `@/lib/sound`.
 */
export function useSound() {
  const muted = useSoundMuted();
  const play = useCallback(
    (name: SoundName, options?: PlayOptions) => playSound(name, options),
    [],
  );
  const setMuted = useCallback((next: boolean) => {
    // El cambio viene de un gesto: se puede habilitar el audio y confirmar con un sonido.
    unlockSound();
    setSoundMuted(next);
    if (!next) playSound("select");
  }, []);
  const toggle = useCallback(() => setMuted(!isSoundMuted()), [setMuted]);
  return { muted, setMuted, toggle, play };
}
