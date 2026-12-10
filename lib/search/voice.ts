"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/** Lo mínimo de la Web Speech API que usa el buscador (TypeScript no la tipa todavía). */
interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean } & ArrayLike<{ transcript: string }>>;
}

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

const noopSubscribe = () => () => {};

export type VoiceState = "idle" | "listening" | "error";

/**
 * Búsqueda por voz con la Web Speech API. Sin soporte en el navegador, `supported` es false y
 * el buscador no muestra el micrófono. Entrega el texto parcial mientras se habla.
 */
export function useVoiceSearch(
  onTranscript: (text: string, final: boolean) => void,
  /** Etiqueta BCP 47 del idioma que se escucha ("es-AR", "en-US"). */
  lang = "es-AR",
) {
  const supported = useSyncExternalStore(
    noopSubscribe,
    () => recognitionConstructor() !== null,
    () => false,
  );
  const [state, setState] = useState<VoiceState>("idle");
  const recognition = useRef<Recognition | null>(null);
  const callback = useRef(onTranscript);
  useEffect(() => {
    callback.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => () => recognition.current?.abort(), []);

  const stop = useCallback(() => recognition.current?.stop(), []);

  const start = useCallback(() => {
    const Constructor = recognitionConstructor();
    if (!Constructor) return;
    recognition.current?.abort();
    const instance = new Constructor();
    instance.lang = lang;
    instance.interimResults = true;
    instance.continuous = false;
    instance.maxAlternatives = 1;
    instance.onresult = (event) => {
      let text = "";
      let final = false;
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result) continue;
        text += result[0]?.transcript ?? "";
        final ||= result.isFinal;
      }
      callback.current(text.trim(), final);
    };
    instance.onerror = (event) => {
      setState(event.error === "aborted" || event.error === "no-speech" ? "idle" : "error");
    };
    instance.onend = () => {
      setState((current) => (current === "listening" ? "idle" : current));
      recognition.current = null;
    };
    recognition.current = instance;
    try {
      instance.start();
      setState("listening");
    } catch {
      setState("error");
    }
  }, [lang]);

  return { supported, state, start, stop };
}
