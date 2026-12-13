import { TranscriptionPipeline, type Transcriber } from "@/lib/signs/audio";
import type { SignSourceError, SignSourceListener, SignTextSource } from "@/lib/signs/sources";

import { createWhisperTranscriber, whisperSupported } from "./whisper";

type CapturableVideo = HTMLVideoElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

/** ¿El navegador puede captar el audio de un `<video>` y correr el modelo? */
export function modelSupported(): boolean {
  if (typeof window === "undefined" || !whisperSupported()) return false;
  const prototype = HTMLMediaElement.prototype as CapturableVideo;
  const audio = "AudioContext" in window || "webkitAudioContext" in window;
  return audio && (Boolean(prototype.captureStream) || Boolean(prototype.mozCaptureStream));
}

/** Código del procesador de audio (AudioWorklet): junta bloques y los manda al hilo principal. */
const WORKLET = `
class SignsTap extends AudioWorkletProcessor {
  constructor() { super(); this.buffer = new Float32Array(4096); this.size = 0; }
  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const length = input[0].length;
    for (let index = 0; index < length; index++) {
      let sum = 0;
      for (let channel = 0; channel < input.length; channel++) sum += input[channel][index];
      this.buffer[this.size++] = sum / input.length;
      if (this.size === this.buffer.length) {
        this.port.postMessage(this.buffer.slice(0));
        this.size = 0;
      }
    }
    return true;
  }
}
registerProcessor("signs-tap", SignsTap);
`;

/** Segundos de audio en cero absoluto, con el video sonando, para darlo por bloqueado (CORS). */
const SILENT_SECONDS = 6;

interface Capture {
  stop(): void;
}

/**
 * Capta el audio del `<video>` sin cambiar cómo suena: `captureStream()` da una copia del
 * audio, que pasa por un AudioWorklet (o un ScriptProcessor donde no hay) y llega en bloques
 * mono. Un video de otro sitio sin CORS no se puede leer: el navegador tira un error o
 * entrega silencio absoluto.
 */
async function captureAudio(
  video: HTMLVideoElement,
  onSamples: (samples: Float32Array, sampleRate: number) => void,
): Promise<Capture> {
  const element = video as CapturableVideo;
  const capture = element.captureStream ?? element.mozCaptureStream;
  if (!capture) throw new DOMException("captureStream", "NotSupportedError");
  const stream = capture.call(element);
  const Context =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const context = new Context();
  let source: MediaStreamAudioSourceNode | null = null;
  let node: AudioNode | null = null;

  const connect = async () => {
    if (source || stream.getAudioTracks().length === 0) return;
    source = context.createMediaStreamSource(stream);
    // La salida va a un nodo mudo: el video ya suena por su cuenta.
    const mute = context.createGain();
    mute.gain.value = 0;
    mute.connect(context.destination);
    if (context.audioWorklet) {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
      try {
        await context.audioWorklet.addModule(url);
        const worklet = new AudioWorkletNode(context, "signs-tap");
        worklet.port.onmessage = (event: MessageEvent<Float32Array>) =>
          onSamples(event.data, context.sampleRate);
        node = worklet;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (!node) {
      const processor = context.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (event) =>
        onSamples(event.inputBuffer.getChannelData(0).slice(0), context.sampleRate);
      node = processor;
    }
    source.connect(node);
    node.connect(mute);
  };

  // Con Media Source la pista de audio puede aparecer después de empezar a reproducir.
  const onTrack = () => void connect();
  stream.addEventListener("addtrack", onTrack);
  await connect();
  void context.resume();

  return {
    stop() {
      stream.removeEventListener("addtrack", onTrack);
      source?.disconnect();
      node?.disconnect();
      void context.close();
    },
  };
}

function captureError(error: unknown): SignSourceError {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "SecurityError") return "cross-origin";
  if (name === "NotSupportedError") return "unsupported";
  return "unknown";
}

/**
 * EXPERIMENTAL Y SIN VERIFICAR. Fuente que transcribe el audio del propio video con un
 * modelo en el dispositivo. `createTranscriber` permite cambiar el modelo (o usar uno de
 * mentira en los tests).
 */
export function createModelSource(
  video: HTMLVideoElement,
  language: string,
  createTranscriber: () => Transcriber = createWhisperTranscriber,
): SignTextSource {
  let stop: (() => void) | null = null;
  return {
    kind: "model",
    start(listener: SignSourceListener) {
      if (stop) return;
      let cancelled = false;
      let capture: Capture | null = null;
      let pipeline: TranscriptionPipeline | null = null;
      const transcriber = createTranscriber();
      stop = () => {
        cancelled = true;
        capture?.stop();
        pipeline?.stop();
        transcriber.dispose();
      };
      const fail = (error: SignSourceError) => {
        if (cancelled) return;
        stop?.();
        stop = null;
        listener.onStatus({ state: "error", error });
      };
      if (!modelSupported()) {
        fail("unsupported");
        return;
      }
      listener.onStatus({ state: "loading", progress: 0 });
      void (async () => {
        try {
          await transcriber.load((progress) => {
            if (!cancelled) listener.onStatus({ state: "loading", progress });
          });
        } catch {
          fail(navigator.onLine === false ? "network" : "model-failed");
          return;
        }
        if (cancelled) return;
        pipeline = new TranscriptionPipeline({
          transcriber,
          language,
          onText: (text) => listener.onSegment({ text, final: true }),
          onError: () => fail("model-failed"),
        });
        let silent = 0;
        try {
          capture = await captureAudio(video, (samples, sampleRate) => {
            let peak = 0;
            for (let index = 0; index < samples.length; index += 64) {
              peak = Math.max(peak, Math.abs(samples[index]!));
            }
            const sounding = !video.paused && !video.muted && video.volume > 0;
            silent = peak === 0 && sounding ? silent + samples.length / sampleRate : 0;
            if (silent > SILENT_SECONDS) fail("cross-origin");
            else pipeline?.push(samples, sampleRate);
          });
        } catch (error) {
          fail(captureError(error));
          return;
        }
        if (cancelled) capture.stop();
        else listener.onStatus({ state: "listening" });
      })();
    },
    stop() {
      stop?.();
      stop = null;
    },
  };
}
