import { describe, expect, it, vi } from "vitest";

import {
  AudioChunker,
  TARGET_SAMPLE_RATE,
  TranscriptionPipeline,
  cleanTranscript,
  resample,
  rms,
  stitchTranscript,
  type Transcriber,
} from "@/lib/signs/audio";

const tone = (seconds: number, rate = TARGET_SAMPLE_RATE, level = 0.5) =>
  Float32Array.from({ length: Math.round(seconds * rate) }, (_, index) =>
    index % 2 === 0 ? level : -level,
  );

/** Transcriptor de mentira: devuelve los textos en orden y deja controlar cuándo termina. */
function fakeTranscriber(texts: string[]) {
  const pending: (() => void)[] = [];
  const transcriber: Transcriber = {
    load: () => Promise.resolve(),
    transcribe: vi.fn(
      () =>
        new Promise<string>((resolve) => {
          const text = texts.shift() ?? "";
          pending.push(() => resolve(text));
        }),
    ),
    dispose: vi.fn(),
  };
  const finish = async () => {
    pending.shift()?.();
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { transcriber, finish };
}

describe("audio para el modelo en el dispositivo", () => {
  it("pasa el audio a 16 kHz", () => {
    expect(resample(new Float32Array(48_000), 48_000, TARGET_SAMPLE_RATE)).toHaveLength(16_000);
    expect(resample(new Float32Array(44_100), 44_100, TARGET_SAMPLE_RATE)).toHaveLength(16_000);
    const same = new Float32Array(10);
    expect(resample(same, 16_000, 16_000)).toBe(same);
    const ramp = resample(Float32Array.from([0, 1, 2, 3]), 2, 4);
    expect([...ramp]).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3]);
  });

  it("mide el volumen", () => {
    expect(rms(new Float32Array(0))).toBe(0);
    expect(rms(new Float32Array(100))).toBe(0);
    expect(rms(tone(0.1, TARGET_SAMPLE_RATE, 0.5))).toBeCloseTo(0.5, 6);
  });

  it("corta ventanas de 4 s que se solapan 0,8 s", () => {
    const chunker = new AudioChunker();
    expect(chunker.push(tone(3), TARGET_SAMPLE_RATE)).toEqual([]);
    const [first, ...rest] = chunker.push(tone(1), TARGET_SAMPLE_RATE);
    expect(rest).toEqual([]);
    expect(first?.samples).toHaveLength(4 * TARGET_SAMPLE_RATE);
    expect(first?.start).toBe(0);
    const [second] = chunker.push(tone(3.2), TARGET_SAMPLE_RATE);
    expect(second?.start).toBeCloseTo(3.2, 6);
    expect(second?.samples).toHaveLength(4 * TARGET_SAMPLE_RATE);
  });

  it("entrega varias ventanas si llega mucho audio junto, también a 48 kHz", () => {
    const chunker = new AudioChunker({ window: 2, overlap: 0.5 });
    const chunks = chunker.push(tone(6.5, 48_000), 48_000);
    expect(chunks.map((chunk) => chunk.start)).toEqual([0, 1.5, 3, 4.5]);
    chunker.reset();
    expect(chunker.push(tone(1), TARGET_SAMPLE_RATE)).toEqual([]);
  });

  it("cose transcripciones vecinas sin repetir el solape", () => {
    expect(stitchTranscript("había una vez un gato", "un gato muy grande")).toBe("muy grande");
    expect(stitchTranscript("Hola, amigo.", "amigo ¿cómo estás?")).toBe("¿cómo estás?");
    expect(stitchTranscript("hola", "perro gato")).toBe("perro gato");
    expect(stitchTranscript("", "hola")).toBe("hola");
    expect(stitchTranscript("un gato", "un gato")).toBe("");
  });

  it("limpia lo que el modelo escribe cuando no hay voz", () => {
    expect(cleanTranscript(" [Música] hola (risas) ♪♪ <|es|> amigo ")).toBe("hola amigo");
    expect(cleanTranscript("[BLANK_AUDIO]")).toBe("");
  });

  it("transcribe ventana por ventana y entrega solo el texto nuevo", async () => {
    const { transcriber, finish } = fakeTranscriber(["hola amigo", "amigo vamos a jugar"]);
    const heard: string[] = [];
    const pipeline = new TranscriptionPipeline({
      transcriber,
      language: "es",
      window: 1,
      overlap: 0.25,
      onText: (text) => heard.push(text),
    });
    pipeline.push(tone(1), TARGET_SAMPLE_RATE);
    await finish();
    pipeline.push(tone(0.75), TARGET_SAMPLE_RATE);
    await finish();
    expect(heard).toEqual(["hola amigo", "vamos a jugar"]);
    expect(transcriber.transcribe).toHaveBeenCalledTimes(2);
    expect(transcriber.transcribe).toHaveBeenLastCalledWith(expect.any(Float32Array), "es");
  });

  it("no manda silencio al modelo", () => {
    const { transcriber } = fakeTranscriber([]);
    const pipeline = new TranscriptionPipeline({
      transcriber,
      language: "es",
      window: 1,
      overlap: 0,
      onText: () => undefined,
    });
    pipeline.push(new Float32Array(3 * TARGET_SAMPLE_RATE), TARGET_SAMPLE_RATE);
    expect(transcriber.transcribe).not.toHaveBeenCalled();
  });

  it("si el modelo va lento, se queda con la ventana más nueva y saltea las viejas", async () => {
    const { transcriber, finish } = fakeTranscriber(["uno", "cuatro"]);
    const heard: string[] = [];
    const pipeline = new TranscriptionPipeline({
      transcriber,
      language: "es",
      window: 1,
      overlap: 0,
      onText: (text) => heard.push(text),
    });
    pipeline.push(tone(1), TARGET_SAMPLE_RATE);
    pipeline.push(tone(3), TARGET_SAMPLE_RATE);
    expect(pipeline.skipped).toBe(2);
    await finish();
    await finish();
    expect(heard).toEqual(["uno", "cuatro"]);
    expect(transcriber.transcribe).toHaveBeenCalledTimes(2);
  });

  it("avisa si el modelo falla y no entrega nada después de stop", async () => {
    const failing: Transcriber = {
      load: () => Promise.resolve(),
      transcribe: () => Promise.reject(new Error("sin memoria")),
      dispose: () => undefined,
    };
    const onError = vi.fn();
    const broken = new TranscriptionPipeline({
      transcriber: failing,
      language: "es",
      window: 1,
      overlap: 0,
      onText: () => undefined,
      onError,
    });
    broken.push(tone(1), TARGET_SAMPLE_RATE);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onError).toHaveBeenCalledTimes(1);

    const { transcriber, finish } = fakeTranscriber(["tarde"]);
    const onText = vi.fn();
    const stopped = new TranscriptionPipeline({
      transcriber,
      language: "es",
      window: 1,
      overlap: 0,
      onText,
    });
    stopped.push(tone(1), TARGET_SAMPLE_RATE);
    stopped.stop();
    await finish();
    stopped.push(tone(1), TARGET_SAMPLE_RATE);
    expect(onText).not.toHaveBeenCalled();
    expect(transcriber.transcribe).toHaveBeenCalledTimes(1);
  });
});
