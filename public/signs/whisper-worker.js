/**
 * EXPERIMENTAL Y SIN VERIFICAR (docs/SIGNS.md).
 *
 * Worker que transcribe audio con Whisper en el dispositivo. Baja la librería
 * (transformers.js) y los pesos del modelo desde internet la primera vez que se usa, en el
 * navegador de la persona; el navegador los guarda en caché. No pasa por el empaquetado de
 * la app: es un archivo estático que solo se pide cuando alguien prende la opción
 * experimental.
 *
 * Mensajes que recibe:  { type: "load" } · { type: "transcribe", id, samples, language }
 * Mensajes que manda:   { type: "progress", progress } · { type: "ready" } ·
 *                       { type: "result", id, text } · { type: "error", id?, message }
 */
const LIBRARY = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
const MODEL = "onnx-community/whisper-base";

const LANGUAGES = { es: "spanish", en: "english" };

let transcriber = null;

async function load() {
  const { pipeline } = await import(LIBRARY);
  const totals = new Map();
  transcriber = await pipeline("automatic-speech-recognition", MODEL, {
    dtype: "q8",
    progress_callback: (event) => {
      if (event.status !== "progress" || !event.total) return;
      totals.set(event.file, [event.loaded, event.total]);
      let loaded = 0;
      let total = 0;
      for (const [fileLoaded, fileTotal] of totals.values()) {
        loaded += fileLoaded;
        total += fileTotal;
      }
      self.postMessage({ type: "progress", progress: total > 0 ? loaded / total : 0 });
    },
  });
  self.postMessage({ type: "ready" });
}

self.onmessage = async (event) => {
  const message = event.data;
  if (message.type === "load") {
    try {
      await load();
    } catch (error) {
      self.postMessage({ type: "error", message: String(error?.message ?? error) });
    }
    return;
  }
  if (message.type === "transcribe") {
    try {
      const language = LANGUAGES[String(message.language).slice(0, 2)] ?? "spanish";
      const output = await transcriber(message.samples, { language, task: "transcribe" });
      const text = Array.isArray(output) ? output.map((item) => item.text).join(" ") : output.text;
      self.postMessage({ type: "result", id: message.id, text: text ?? "" });
    } catch (error) {
      self.postMessage({ type: "error", id: message.id, message: String(error?.message ?? error) });
    }
  }
};
