import type { Transcriber } from "@/lib/signs/audio";

/**
 * EXPERIMENTAL Y SIN VERIFICAR. Transcriptor con Whisper en un Web Worker
 * (`public/signs/whisper-worker.js`). El worker baja la librería y los pesos del modelo en el
 * navegador de la persona, a pedido: no forman parte del build ni del JavaScript de ninguna
 * pantalla. En el entorno donde se escribió esto no hay acceso a esos servidores, así que la
 * transcripción real nunca se probó (docs/SIGNS.md).
 */
const WORKER_PATH = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/signs/whisper-worker.js`;

type WorkerMessage =
  | { type: "progress"; progress: number }
  | { type: "ready" }
  | { type: "result"; id: number; text: string }
  | { type: "error"; id?: number; message: string };

export const whisperSupported = () =>
  typeof Worker !== "undefined" && typeof WebAssembly !== "undefined";

export function createWhisperTranscriber(): Transcriber {
  let worker: Worker | null = null;
  let nextId = 0;
  const pending = new Map<
    number,
    { resolve: (text: string) => void; reject: (e: Error) => void }
  >();

  const failAll = (error: Error) => {
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  };

  return {
    load(onProgress) {
      return new Promise<void>((resolve, reject) => {
        try {
          worker = new Worker(WORKER_PATH, { type: "module" });
        } catch (error) {
          reject(error instanceof Error ? error : new Error("worker"));
          return;
        }
        worker.onerror = (event) => {
          const error = new Error(event.message || "worker");
          reject(error);
          failAll(error);
        };
        worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
          const message = event.data;
          if (message.type === "progress") onProgress?.(message.progress);
          else if (message.type === "ready") resolve();
          else if (message.type === "result") {
            pending.get(message.id)?.resolve(message.text);
            pending.delete(message.id);
          } else if (message.id === undefined) {
            const error = new Error(message.message);
            reject(error);
            failAll(error);
          } else {
            pending.get(message.id)?.reject(new Error(message.message));
            pending.delete(message.id);
          }
        };
        worker.postMessage({ type: "load" });
      });
    },
    transcribe(samples, language) {
      return new Promise<string>((resolve, reject) => {
        if (!worker) {
          reject(new Error("worker"));
          return;
        }
        const id = nextId++;
        pending.set(id, { resolve, reject });
        worker.postMessage({ type: "transcribe", id, samples, language }, [samples.buffer]);
      });
    },
    dispose() {
      worker?.terminate();
      worker = null;
      failAll(new Error("disposed"));
    },
  };
}
