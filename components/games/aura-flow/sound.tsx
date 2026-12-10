"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { AudioEngine } from "@/lib/games/aura-flow/audio/engine";
import { cueForEvent, tickCue, type Listener } from "@/lib/games/aura-flow/audio/routing";
import {
  DEFAULT_SOUND,
  readSoundSettings,
  writeSoundSettings,
  type SoundSettings,
} from "@/lib/games/aura-flow/audio/settings";
import type { AuraFlowClient } from "@/lib/games/aura-flow/client/session";
import { createBrowserStore, type KeyValueStore } from "@/lib/games/aura-flow/client/storage";
import type { RoomView } from "@/lib/games/aura-flow/protocol";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

/**
 * Sonido de Aura Flow en el navegador: un motor por pestaña, preferencias guardadas en el
 * dispositivo y los hooks que conectan los eventos de la partida con los cues.
 */

let engine: AudioEngine | null = null;
let store: KeyValueStore | null = null;
let settings: SoundSettings | null = null;
const listeners = new Set<() => void>();

const getStore = () => (store ??= createBrowserStore());
const currentSettings = () => (settings ??= readSoundSettings(getStore()));

function getEngine(): AudioEngine {
  if (!engine) {
    engine = new AudioEngine();
    engine.configure(currentSettings());
  }
  return engine;
}

function updateSettings(patch: Partial<SoundSettings>): void {
  settings = { ...currentSettings(), ...patch };
  writeSoundSettings(getStore(), settings);
  getEngine().configure(settings);
  // Subir el volumen es un gesto: aprovecha para habilitar el audio.
  getEngine().unlock();
  for (const listener of [...listeners]) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSoundSettings(): [SoundSettings, (patch: Partial<SoundSettings>) => void] {
  const value = useSyncExternalStore(subscribe, currentSettings, () => DEFAULT_SOUND);
  return [value, updateSettings];
}

/** Los navegadores habilitan el audio recién con un gesto: el primer tap o tecla lo activa. */
function useAudioUnlock(): void {
  useEffect(() => {
    const unlock = () => getEngine().unlock();
    window.addEventListener("pointerdown", unlock, { capture: true });
    window.addEventListener("keydown", unlock, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", unlock, { capture: true });
      window.removeEventListener("keydown", unlock, { capture: true });
    };
  }, []);
}

/**
 * Sonidos de la partida en esta pantalla. La TV suena todo (y el roce de la tinta); el
 * celular, solo lo personal (`audio/routing.ts`).
 */
export function useGameSounds(
  client: AuraFlowClient | null,
  view: RoomView | null,
  secondsLeft: number | null,
): void {
  useAudioUnlock();
  const listener: Listener | null =
    view === null
      ? null
      : view.role === "board"
        ? { kind: "board" }
        : { kind: "player", playerId: view.you, drawerId: view.round?.drawerId ?? null };
  const listenerRef = useRef(listener);
  useEffect(() => {
    listenerRef.current = listener;
  });

  useEffect(() => {
    if (!client) return;
    return client.onEvent((event) => {
      const current = listenerRef.current;
      const cue = current ? cueForEvent(event, current) : null;
      if (cue) getEngine().play(cue);
    });
  }, [client]);

  // Roce de tinta en la TV cuando empieza cada trazo.
  const isBoard = view?.role === "board";
  useEffect(() => {
    if (!client || !isBoard) return;
    const seen = new Set<string>();
    return client.board.subscribe((event) => {
      if (event.type === "reset") seen.clear();
      else if (event.type === "points" && !seen.has(event.stroke.id)) {
        seen.add(event.stroke.id);
        if (event.stroke.tool === "pen") getEngine().play("ink");
      }
    });
  }, [client, isBoard]);

  // Tictac de los últimos 10 segundos: en la TV y en el celular de quien dibuja.
  const ticking = view?.phase === "DRAWING" && (view.role === "board" || view.role === "drawer");
  const previous = useRef<number | null>(null);
  useEffect(() => {
    const cue = ticking ? tickCue(secondsLeft, previous.current) : null;
    previous.current = secondsLeft;
    if (cue) getEngine().play(cue);
  }, [secondsLeft, ticking]);
}

// ── Controles ───────────────────────────────────────────────────────────────

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-[1.3em] fill-none stroke-current">
      <path d="M4 9h4l5-4v14l-5-4H4z" strokeWidth={1.8} strokeLinejoin="round" />
      {muted ? (
        <path d="m17 9 5 6m0-6-5 6" strokeWidth={1.8} strokeLinecap="round" />
      ) : (
        <path
          d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"
          strokeWidth={1.8}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

const copy = defineCopy({
  es: { unmute: "Activar sonido", mute: "Silenciar", volume: "Volumen" },
  en: { unmute: "Turn sound on", mute: "Mute", volume: "Volume" },
});

/** Mute rápido: un toque (o OK en el control remoto). */
export function SoundToggle({ className }: { className?: string }) {
  const [sound, setSound] = useSoundSettings();
  const t = copy[useLocale()];
  return (
    <button
      type="button"
      aria-pressed={!sound.muted}
      aria-label={sound.muted ? t.unmute : t.mute}
      title={sound.muted ? t.unmute : t.mute}
      onClick={() => setSound({ muted: !sound.muted })}
      className={cn(
        "grid min-h-12 min-w-12 place-items-center rounded-full border border-white/10 bg-surface-1/80 text-text-secondary backdrop-blur",
        "transition-[transform,color] duration-(--duration-fast) hover:text-text-primary focus-visible:scale-105",
        className,
      )}
    >
      <SpeakerIcon muted={sound.muted} />
    </button>
  );
}

/** Mute y volumen de este dispositivo (independiente de la TV y de los demás celulares). */
export function SoundControl({ className }: { className?: string }) {
  const [sound, setSound] = useSoundSettings();
  const t = copy[useLocale()];
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <SoundToggle />
      <label className="flex flex-1 items-center gap-3 text-body text-text-secondary">
        <span className="shrink-0">{t.volume}</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(sound.volume * 100)}
          disabled={sound.muted}
          onChange={(event) => setSound({ volume: Number(event.target.value) / 100 })}
          className="min-w-0 flex-1 accent-brand-violet disabled:opacity-40"
        />
      </label>
    </div>
  );
}
