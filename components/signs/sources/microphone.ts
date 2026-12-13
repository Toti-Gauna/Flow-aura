import {
  createSharedSpeechSession,
  speechSupported,
  type SpeechErrorReason,
} from "@/components/voice/speech";
import type { SignSourceError, SignSourceListener, SignTextSource } from "@/lib/signs/sources";

const ERRORS: Readonly<Record<SpeechErrorReason, SignSourceError>> = {
  "not-allowed": "not-allowed",
  "audio-capture": "no-microphone",
  network: "network",
  "no-speech": "unknown",
  unknown: "unknown",
};

/** ¿Este navegador puede reconocer voz por el micrófono? */
export const microphoneSupported = speechSupported;

/**
 * Voz por el micrófono con la Web Speech API del navegador (la misma envoltura que usan los
 * comandos de voz, compartiendo el único reconocimiento que deja el navegador). Entrega
 * resultados parciales y finales sin tiempo: se señan apenas llegan.
 */
export function createMicrophoneSource(lang: string): SignTextSource {
  let stop: (() => void) | null = null;
  return {
    kind: "microphone",
    start(listener: SignSourceListener) {
      if (stop) return;
      if (!speechSupported()) {
        listener.onStatus({ state: "error", error: "unsupported" });
        return;
      }
      let failed = false;
      const session = createSharedSpeechSession(lang, {
        onResult: (text, final) => listener.onSegment({ text, final }),
        onStatus: (status) => {
          if (status === "off") {
            if (!failed) listener.onStatus({ state: "idle" });
          } else {
            listener.onStatus({ state: status === "listening" ? "listening" : "starting" });
          }
        },
        onError: (reason, fatal) => {
          if (!fatal) return;
          failed = true;
          listener.onStatus({ state: "error", error: ERRORS[reason] });
        },
      });
      stop = () => session.stop();
      session.start();
    },
    stop() {
      stop?.();
      stop = null;
    },
  };
}
