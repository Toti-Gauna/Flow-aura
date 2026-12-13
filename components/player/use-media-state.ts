"use client";

import { useEffect, useState, type RefObject } from "react";

/** Lo que muestran los controles, leído de los eventos del `<video>`. */
export interface MediaState {
  /** Ya hay metadatos (duración conocida). */
  ready: boolean;
  paused: boolean;
  ended: boolean;
  /** Esperando datos (buffering). */
  waiting: boolean;
  currentTime: number;
  duration: number;
  /** Hasta dónde está descargado a partir de la posición actual. */
  bufferedEnd: number;
  volume: number;
  muted: boolean;
  rate: number;
}

const INITIAL: MediaState = {
  ready: false,
  paused: true,
  ended: false,
  waiting: false,
  currentTime: 0,
  duration: 0,
  bufferedEnd: 0,
  volume: 1,
  muted: false,
  rate: 1,
};

const EVENTS = [
  "loadedmetadata",
  "durationchange",
  "timeupdate",
  "progress",
  "play",
  "pause",
  "playing",
  "waiting",
  "seeking",
  "seeked",
  "ended",
  "volumechange",
  "ratechange",
  "emptied",
] as const;

function bufferedEnd(video: HTMLVideoElement): number {
  const { buffered, currentTime } = video;
  for (let index = 0; index < buffered.length; index += 1) {
    if (buffered.start(index) <= currentTime + 0.5 && currentTime <= buffered.end(index)) {
      return buffered.end(index);
    }
  }
  return currentTime;
}

function snapshot(video: HTMLVideoElement, waiting: boolean): MediaState {
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  return {
    ready: video.readyState >= HTMLMediaElement.HAVE_METADATA,
    paused: video.paused,
    ended: video.ended,
    waiting,
    currentTime: video.currentTime,
    duration,
    bufferedEnd: bufferedEnd(video),
    volume: video.volume,
    muted: video.muted,
    rate: video.playbackRate,
  };
}

/** Estado del `<video>` para los controles (se actualiza con cada evento de reproducción). */
export function useMediaState(video: HTMLVideoElement | null): MediaState {
  const [state, setState] = useState<MediaState>(INITIAL);

  useEffect(() => {
    if (!video) return;
    let waiting = false;
    const update = (event?: Event) => {
      if (event?.type === "waiting" || event?.type === "seeking") waiting = true;
      if (event?.type === "playing" || event?.type === "seeked" || event?.type === "pause") {
        waiting = false;
      }
      if (event?.type === "emptied") waiting = false;
      setState(snapshot(video, waiting && !video.paused));
    };
    for (const type of EVENTS) video.addEventListener(type, update);
    update();
    return () => {
      for (const type of EVENTS) video.removeEventListener(type, update);
    };
  }, [video]);

  return state;
}

/** Texto de los cues de un `<video>` nativo que se están mostrando. */
function nativeCueText(video: HTMLVideoElement): string {
  const lines: string[] = [];
  for (const track of Array.from(video.textTracks ?? [])) {
    if (track.mode !== "showing") continue;
    for (const cue of Array.from(track.activeCues ?? [])) {
      if ("text" in cue && typeof cue.text === "string") lines.push(cue.text);
    }
  }
  return lines.join("\n");
}

const tidy = (text: string) =>
  text
    .replace(/<[^>]+>/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();

/**
 * Texto del subtítulo que está en pantalla ahora (vacío si no hay ninguno o están
 * apagados). Lee los dos caminos del player: el contenedor donde Shaka dibuja los cues
 * (`container`, el mismo que recibe `attachStream`) y las pistas nativas del `<video>`.
 * Sirve para lo que acompaña al subtítulo (p. ej. un intérprete de señas).
 */
export function useActiveCueText(
  video: HTMLVideoElement | null,
  container: RefObject<HTMLElement | null>,
): string {
  const [text, setText] = useState("");

  useEffect(() => {
    if (!video) return;
    const host = container.current;
    const update = () => {
      const drawn = host?.querySelector(".shaka-text-container")?.textContent ?? "";
      setText(tidy(drawn) || tidy(nativeCueText(video)));
    };
    const observer = host ? new MutationObserver(update) : null;
    observer?.observe(host as HTMLElement, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    // No todos los navegadores de TV (ni jsdom) tienen la lista de pistas completa.
    const tracks: Partial<TextTrackList> = video.textTracks ?? {};
    const watched = new Set<TextTrack>();
    const watch = () => {
      for (const track of Array.from(video.textTracks ?? [])) {
        if (watched.has(track)) continue;
        watched.add(track);
        track.addEventListener("cuechange", update);
      }
      update();
    };
    tracks.addEventListener?.("addtrack", watch);
    tracks.addEventListener?.("change", update);
    video.addEventListener("emptied", update);
    watch();
    return () => {
      observer?.disconnect();
      tracks.removeEventListener?.("addtrack", watch);
      tracks.removeEventListener?.("change", update);
      video.removeEventListener("emptied", update);
      for (const track of watched) track.removeEventListener("cuechange", update);
    };
  }, [video, container]);

  return text;
}
