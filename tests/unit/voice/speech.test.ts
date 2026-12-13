import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSpeechSession,
  mapSpeechError,
  speechSupported,
  type SpeechCallbacks,
} from "@/components/voice/speech";

import { FakeRecognition, installFakeSpeech, removeFakeSpeech } from "./fake-speech";

function callbacks() {
  return {
    onResult: vi.fn<SpeechCallbacks["onResult"]>(),
    onStatus: vi.fn<SpeechCallbacks["onStatus"]>(),
    onError: vi.fn<SpeechCallbacks["onError"]>(),
  };
}

describe("reconocimiento de voz", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    installFakeSpeech();
  });

  afterEach(() => {
    vi.useRealTimers();
    removeFakeSpeech();
  });

  it("detecta el soporte (con y sin prefijo)", () => {
    expect(speechSupported()).toBe(true);
    removeFakeSpeech();
    expect(speechSupported()).toBe(false);
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = FakeRecognition;
    expect(speechSupported()).toBe(true);
  });

  it("escucha de corrido, con parciales, en el idioma pedido", () => {
    const cb = callbacks();
    createSpeechSession("es-AR", cb).start();
    const recognition = FakeRecognition.current;
    expect(recognition).toMatchObject({
      lang: "es-AR",
      continuous: true,
      interimResults: true,
      started: true,
    });
    expect(cb.onStatus.mock.calls).toEqual([["starting"], ["listening"]]);
  });

  it("entrega los parciales y cada frase final una sola vez", () => {
    const cb = callbacks();
    createSpeechSession("es-AR", cb).start();
    const recognition = FakeRecognition.current;
    recognition.say("ir a", false);
    recognition.say("ir a en vivo", false);
    recognition.say(" ir a en vivo ", true);
    recognition.say("volver", true);
    expect(cb.onResult.mock.calls).toEqual([
      ["ir a", false],
      ["ir a en vivo", false],
      ["ir a en vivo", true],
      ["volver", true],
    ]);
  });

  it("si el navegador corta por silencio, vuelve a escuchar solo", () => {
    const cb = callbacks();
    createSpeechSession("es-AR", cb).start();
    FakeRecognition.current.fail("no-speech");
    FakeRecognition.current.end();
    expect(cb.onError).not.toHaveBeenCalled();
    expect(FakeRecognition.instances).toHaveLength(1);
    vi.advanceTimersByTime(300);
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(FakeRecognition.current.started).toBe(true);
    expect(cb.onStatus).toHaveBeenLastCalledWith("listening");
  });

  it("si sigue cortando sin oír nada, espera cada vez más", () => {
    createSpeechSession("es-AR", callbacks()).start();
    FakeRecognition.current.end();
    vi.advanceTimersByTime(250);
    expect(FakeRecognition.instances).toHaveLength(2);
    FakeRecognition.current.end();
    vi.advanceTimersByTime(250);
    expect(FakeRecognition.instances).toHaveLength(2);
    vi.advanceTimersByTime(250);
    expect(FakeRecognition.instances).toHaveLength(3);
    // Oír algo vuelve la espera al mínimo.
    FakeRecognition.current.say("hola");
    FakeRecognition.current.end();
    vi.advanceTimersByTime(250);
    expect(FakeRecognition.instances).toHaveLength(4);
  });

  it("apagada no reinicia, y lo que llegue tarde se ignora", () => {
    const cb = callbacks();
    const session = createSpeechSession("es-AR", cb);
    session.start();
    const recognition = FakeRecognition.current;
    session.stop();
    expect(recognition.aborted).toBe(true);
    expect(cb.onStatus).toHaveBeenLastCalledWith("off");
    recognition.say("pausa");
    recognition.end();
    vi.advanceTimersByTime(10_000);
    expect(cb.onResult).not.toHaveBeenCalled();
    expect(FakeRecognition.instances).toHaveLength(1);
  });

  it.each(["not-allowed", "service-not-allowed", "audio-capture"])(
    "%s: deja de escuchar y avisa",
    (error) => {
      const cb = callbacks();
      createSpeechSession("es-AR", cb).start();
      FakeRecognition.current.fail(error);
      FakeRecognition.current.end();
      vi.advanceTimersByTime(10_000);
      expect(cb.onError).toHaveBeenCalledExactlyOnceWith(mapSpeechError(error), true);
      expect(cb.onStatus).toHaveBeenLastCalledWith("off");
      expect(FakeRecognition.instances).toHaveLength(1);
    },
  );

  it("sin red reintenta y a la tercera se rinde", () => {
    const cb = callbacks();
    createSpeechSession("es-AR", cb).start();
    for (let attempt = 0; attempt < 2; attempt++) {
      FakeRecognition.current.fail("network");
      FakeRecognition.current.end();
      vi.advanceTimersByTime(5000);
    }
    expect(cb.onError.mock.calls).toEqual([
      ["network", false],
      ["network", false],
    ]);
    expect(FakeRecognition.instances).toHaveLength(3);
    FakeRecognition.current.fail("network");
    expect(cb.onError).toHaveBeenLastCalledWith("network", true);
    expect(cb.onStatus).toHaveBeenLastCalledWith("off");
  });

  it("cambiar de idioma reabre el micrófono en el idioma nuevo", () => {
    const session = createSpeechSession("es-AR", callbacks());
    session.start();
    const first = FakeRecognition.current;
    session.setLang("en-US");
    expect(first.aborted).toBe(true);
    expect(FakeRecognition.current).not.toBe(first);
    expect(FakeRecognition.current).toMatchObject({ lang: "en-US", started: true });
  });

  it("sin soporte, prender avisa y queda apagada", () => {
    removeFakeSpeech();
    const cb = callbacks();
    createSpeechSession("es-AR", cb).start();
    expect(cb.onError).toHaveBeenCalledExactlyOnceWith("unknown", true);
    expect(cb.onStatus).toHaveBeenLastCalledWith("off");
  });

  it("mapSpeechError nombra los errores de la API", () => {
    expect(mapSpeechError("not-allowed")).toBe("not-allowed");
    expect(mapSpeechError("service-not-allowed")).toBe("not-allowed");
    expect(mapSpeechError("audio-capture")).toBe("audio-capture");
    expect(mapSpeechError("network")).toBe("network");
    expect(mapSpeechError("no-speech")).toBe("no-speech");
    expect(mapSpeechError("language-not-supported")).toBe("unknown");
    expect(mapSpeechError("aborted")).toBeNull();
  });
});
