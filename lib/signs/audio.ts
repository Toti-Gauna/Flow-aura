/**
 * Piezas puras para transcribir audio en el dispositivo (fuente experimental `model`):
 * cortar el audio en ventanas de 16 kHz mono con solape y coser las transcripciones de
 * ventanas vecinas sin repetir palabras. El modelo en sí queda detrás de `Transcriber`.
 */
import { normalizeWord } from "./planner";

export const TARGET_SAMPLE_RATE = 16_000;

/** Quien transcribe una ventana de audio (el modelo real o uno de mentira en los tests). */
export interface Transcriber {
  /** Prepara el modelo; `onProgress` recibe el avance de la descarga (0–1). */
  load(onProgress?: (progress: number) => void): Promise<void>;
  /** Audio mono a 16 kHz → texto. */
  transcribe(samples: Float32Array, language: string): Promise<string>;
  dispose(): void;
}

/** Pasa audio mono a otra frecuencia de muestreo (interpolación lineal). */
export function resample(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to || input.length === 0) return input;
  const length = Math.max(1, Math.round((input.length * to) / from));
  const output = new Float32Array(length);
  const ratio = from / to;
  for (let index = 0; index < length; index += 1) {
    const position = index * ratio;
    const left = Math.floor(position);
    const right = Math.min(input.length - 1, left + 1);
    const mix = position - left;
    output[index] = input[left]! * (1 - mix) + input[right]! * mix;
  }
  return output;
}

/** Volumen medio (RMS) de una ventana. */
export function rms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let index = 0; index < samples.length; index += 1) sum += samples[index]! ** 2;
  return Math.sqrt(sum / samples.length);
}

export interface AudioChunk {
  readonly samples: Float32Array;
  /** Segundos de audio recibidos hasta el comienzo de la ventana. */
  readonly start: number;
  readonly rms: number;
}

export interface ChunkerOptions {
  /** Largo de cada ventana, en segundos (por defecto 4). */
  readonly window?: number;
  /** Cuánto se repite del final de la ventana anterior (por defecto 0,8 s). */
  readonly overlap?: number;
}

/**
 * Junta audio de cualquier frecuencia y entrega ventanas de 16 kHz con solape: una palabra
 * cortada en el borde de una ventana entra entera en la siguiente.
 */
export class AudioChunker {
  private readonly windowSize: number;
  private readonly step: number;
  private buffer = new Float32Array(0);
  private consumed = 0;

  constructor(options: ChunkerOptions = {}) {
    const window = options.window ?? 4;
    const overlap = Math.min(options.overlap ?? 0.8, window / 2);
    this.windowSize = Math.round(window * TARGET_SAMPLE_RATE);
    this.step = Math.round((window - overlap) * TARGET_SAMPLE_RATE);
  }

  /** Agrega audio mono; devuelve las ventanas que se completaron. */
  push(samples: Float32Array, sampleRate: number): AudioChunk[] {
    const incoming = resample(samples, sampleRate, TARGET_SAMPLE_RATE);
    const merged = new Float32Array(this.buffer.length + incoming.length);
    merged.set(this.buffer);
    merged.set(incoming, this.buffer.length);
    this.buffer = merged;
    const chunks: AudioChunk[] = [];
    while (this.buffer.length >= this.windowSize) {
      const window = this.buffer.slice(0, this.windowSize);
      chunks.push({ samples: window, start: this.consumed / TARGET_SAMPLE_RATE, rms: rms(window) });
      this.buffer = this.buffer.slice(this.step);
      this.consumed += this.step;
    }
    return chunks;
  }

  reset(): void {
    this.buffer = new Float32Array(0);
    this.consumed = 0;
  }
}

const words = (text: string) => text.split(/\s+/).filter(Boolean);
const key = (word: string) => normalizeWord(word).replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Cose la transcripción de una ventana con la anterior: saca del comienzo de `next` las
 * palabras que repiten el final de `previous` (el solape). Devuelve solo lo nuevo.
 */
export function stitchTranscript(previous: string, next: string, maxOverlap = 8): string {
  const before = words(previous).map(key).filter(Boolean);
  const after = words(next);
  const afterKeys = after.map(key);
  const limit = Math.min(maxOverlap, before.length, after.length);
  for (let size = limit; size > 0; size -= 1) {
    const tail = before.slice(before.length - size);
    if (tail.every((word, index) => word === afterKeys[index])) return after.slice(size).join(" ");
  }
  return after.join(" ");
}

/** Lo que Whisper escribe cuando no hay voz: no es texto para señar. */
export function cleanTranscript(text: string): string {
  return text
    .replace(/\[[^\]]*\]|\([^)]*\)|<\|[^|]*\|>/g, " ")
    .replace(/[♪♫]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Por debajo de este volumen la ventana se considera silencio y no se transcribe. */
export const SILENCE_RMS = 0.004;

export interface TranscriptionPipelineOptions extends ChunkerOptions {
  readonly transcriber: Transcriber;
  readonly language: string;
  /** Texto nuevo (ya cosido con lo anterior). */
  readonly onText: (text: string) => void;
  readonly onError?: (error: unknown) => void;
}

/**
 * Audio → ventanas → transcripción → texto nuevo. Transcribe de a una ventana: si el modelo
 * va más lento que el audio, se queda con la ventana más reciente y saltea las viejas (mejor
 * perder una frase que señar con medio minuto de atraso).
 */
export class TranscriptionPipeline {
  private readonly chunker: AudioChunker;
  private readonly options: TranscriptionPipelineOptions;
  private waiting: AudioChunk | null = null;
  private running = false;
  private stopped = false;
  private last = "";
  private skippedCount = 0;

  constructor(options: TranscriptionPipelineOptions) {
    this.options = options;
    this.chunker = new AudioChunker(options);
  }

  /** Ventanas salteadas porque el modelo no dio abasto. */
  get skipped(): number {
    return this.skippedCount;
  }

  push(samples: Float32Array, sampleRate: number): void {
    if (this.stopped) return;
    for (const chunk of this.chunker.push(samples, sampleRate)) {
      if (chunk.rms < SILENCE_RMS) {
        this.last = "";
        continue;
      }
      if (this.waiting) {
        this.skippedCount += 1;
        // Se perdió una ventana: lo anterior ya no sirve para coser.
        this.last = "";
      }
      this.waiting = chunk;
    }
    void this.drain();
  }

  private async drain(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      while (this.waiting && !this.stopped) {
        const chunk = this.waiting;
        this.waiting = null;
        const raw = await this.options.transcriber.transcribe(chunk.samples, this.options.language);
        if (this.stopped) break;
        const text = cleanTranscript(raw);
        const fresh = stitchTranscript(this.last, text);
        this.last = text;
        if (fresh) this.options.onText(fresh);
      }
    } catch (error) {
      this.options.onError?.(error);
    } finally {
      this.running = false;
    }
  }

  stop(): void {
    this.stopped = true;
    this.waiting = null;
    this.chunker.reset();
  }
}
