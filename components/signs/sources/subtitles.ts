import { cueStoreFor, type TextCue } from "@/lib/signs/cues";
import type { SignSourceListener, SignTextSource } from "@/lib/signs/sources";

const isSubtitleTrack = (track: TextTrack) =>
  (track.kind === "subtitles" || track.kind === "captions") && track.mode !== "disabled";

/** El subtítulo activo del `<video>`: de Shaka (almacén de cues) o de las pistas nativas. */
export function activeCue(video: HTMLVideoElement): TextCue | null {
  const time = video.currentTime;
  const stored = cueStoreFor(video).at(time);
  if (stored) return stored;
  for (const track of Array.from(video.textTracks)) {
    if (!isSubtitleTrack(track)) continue;
    for (const cue of Array.from(track.activeCues ?? [])) {
      const text = "text" in cue && typeof cue.text === "string" ? cue.text : "";
      if (text.trim()) return { start: cue.startTime, end: cue.endTime, text };
    }
  }
  return null;
}

/**
 * Subtítulos como fuente: cada vez que cambia el cue activo entrega su texto con el tiempo
 * del video (`start`/`end`), para que las señas vayan sincronizadas con la reproducción.
 */
export function createSubtitleSource(video: HTMLVideoElement): SignTextSource {
  let cleanup: (() => void) | null = null;
  return {
    kind: "subtitles",
    start(listener: SignSourceListener) {
      if (cleanup) return;
      let last: string | null = null;
      const check = () => {
        const cue = activeCue(video);
        const key = cue ? `${cue.start}|${cue.end}|${cue.text}` : "";
        if (key === last) return;
        last = key;
        listener.onSegment(
          cue ? { text: cue.text, final: true, start: cue.start, end: cue.end } : null,
        );
      };
      const events = ["timeupdate", "seeked", "playing", "emptied"] as const;
      for (const type of events) video.addEventListener(type, check);
      // `timeupdate` llega unas cuatro veces por segundo: el intervalo afina el comienzo.
      const interval = window.setInterval(check, 100);
      listener.onStatus({ state: "listening" });
      check();
      cleanup = () => {
        for (const type of events) video.removeEventListener(type, check);
        window.clearInterval(interval);
      };
    },
    stop() {
      cleanup?.();
      cleanup = null;
    },
  };
}
