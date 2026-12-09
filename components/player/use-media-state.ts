"use client";

import { useEffect, useState } from "react";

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
