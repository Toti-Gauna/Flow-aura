import { DEVICE_STORAGE, type CapabilityProbe } from "./boot";
import { refreshCapability } from "./store";

/** Duración del micro-benchmark de tiempo de cuadro. */
export const BENCHMARK_MS = 500;

/** Renderer de WebGL (GPU), o null si el navegador no tiene WebGL. */
export function readGpu(doc: Document = document): string | null {
  const canvas = doc.createElement("canvas");
  const gl = (canvas.getContext("webgl") ??
    canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
  if (!gl) return null;
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer: unknown = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return typeof renderer === "string" ? renderer : null;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Mediana del intervalo entre cuadros durante `durationMs` (la mediana ignora tirones sueltos). */
export function measureFrameTime(durationMs = BENCHMARK_MS): Promise<number> {
  return new Promise((resolve) => {
    const deltas: number[] = [];
    let start: number | null = null;
    let last = 0;
    const tick = (time: number) => {
      if (start === null) start = time;
      else deltas.push(time - last);
      last = time;
      if (time - start < durationMs) requestAnimationFrame(tick);
      else resolve(median(deltas));
    };
    requestAnimationFrame(tick);
  });
}

export function readProbe(): CapabilityProbe | null {
  try {
    const probe = JSON.parse(
      localStorage.getItem(DEVICE_STORAGE.probe) ?? "null",
    ) as CapabilityProbe | null;
    return probe?.ua === navigator.userAgent ? probe : null;
  } catch {
    return null;
  }
}

let running: Promise<void> | null = null;

/**
 * Completa la detección con lo que el script de arranque no puede medir sin demorar el
 * primer pintado: la GPU y 500 ms de tiempo de cuadro. Corre una vez por dispositivo (se
 * guarda por user agent) con la pestaña visible y el hilo principal libre.
 */
export function probeCapability(): Promise<void> {
  if (running) return running;
  if (readProbe() || document.visibilityState !== "visible") return Promise.resolve();
  running = (async () => {
    const gpu = readGpu();
    const frameTimeMs = await measureFrameTime();
    const probe: CapabilityProbe = { ua: navigator.userAgent, gpu, frameTimeMs };
    try {
      localStorage.setItem(DEVICE_STORAGE.probe, JSON.stringify(probe));
    } catch {
      // Sin almacenamiento se vuelve a medir en la próxima visita.
    }
    refreshCapability();
    document.documentElement.dataset.capabilitySettled = "true";
  })();
  return running;
}
