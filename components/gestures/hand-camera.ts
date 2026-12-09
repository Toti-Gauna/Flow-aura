import type { HandLandmarker, HandLandmarkerOptions } from "@mediapipe/tasks-vision";

import type { HandLandmarks } from "@/lib/gestures";

/** Versión de `@mediapipe/tasks-vision` (la del CDN de respaldo tiene que ser la misma). */
export const MEDIAPIPE_VERSION = "1.3.0";

/** Modelo de manos oficial de MediaPipe (float16, ~7,8 MB). */
export const HAND_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

/**
 * De dónde sale el runtime WASM, en orden: el propio sitio (lo copia
 * scripts/copy-mediapipe.mjs al instalar y al compilar) y, si no está, jsDelivr con la
 * misma versión del paquete.
 */
export function wasmSources(): string[] {
  return [
    `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/mediapipe/wasm`,
    `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`,
  ];
}

/** Ancho/alto de la imagen de la cámara (4:3 hasta que llegue el primer cuadro). */
export const aspectOf = (video: HTMLVideoElement) =>
  video.videoWidth > 0 && video.videoHeight > 0 ? video.videoWidth / video.videoHeight : 4 / 3;

/** Tiempo máximo para que arranque un delegado ya con el modelo bajado (ms). */
const INIT_TIMEOUT_MS = 15_000;

export interface HandFrame {
  /** Los 21 puntos de cada mano, en la imagen (0–1, sin espejar). */
  hands: HandLandmarks[];
  /** Los mismos puntos en 3D (metros, con profundidad), en el mismo orden. */
  world: HandLandmarks[];
  /** ms (performance.now) */
  t: number;
  /** Ancho/alto de la imagen de la cámara. */
  aspect: number;
}

export interface HandCamera {
  video: HTMLVideoElement;
  /** La imagen de la cámara: otras vistas (la bienvenida, el sandbox) la muestran también. */
  stream: MediaStream;
  stop: () => void;
}

/** Etapas de la carga, para mostrar el avance. `progress` va de 0 a 1 mientras baja el modelo. */
export type HandCameraStage =
  { stage: "camera" } | { stage: "model"; progress: number | null } | { stage: "starting" };

export type CameraError = "denied" | "unavailable" | "model";

export class HandCameraError extends Error {
  constructor(
    readonly reason: CameraError,
    options?: ErrorOptions,
  ) {
    super(reason, options);
  }
}

const OPTIONS: Omit<HandLandmarkerOptions, "baseOptions"> = {
  runningMode: "VIDEO",
  numHands: 2,
  minHandDetectionConfidence: 0.6,
  minHandPresenceConfidence: 0.6,
  minTrackingConfidence: 0.5,
};

/** Baja el modelo una sola vez (los reintentos con otro delegado o runtime lo reusan). */
async function fetchModel(onProgress: (progress: number | null) => void): Promise<Uint8Array> {
  const response = await fetch(HAND_MODEL_URL);
  if (!response.ok) throw new Error(`Modelo de manos: HTTP ${response.status}`);
  const total = Number(response.headers.get("content-length")) || 0;
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array(await response.arrayBuffer());
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress(total > 0 ? Math.min(loaded / total, 1) : null);
  }
  const model = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    model.set(chunk, offset);
    offset += chunk.length;
  }
  return model;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("Tiempo de espera agotado")), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

type Delegate = "GPU" | "CPU";

/**
 * Crea el Hand Landmarker probando cada runtime con GPU y después con CPU. Sin WebGL
 * (algunas TVs) o con una GPU que no responde (Safari de iOS, a veces), la CPU alcanza para
 * dos manos.
 */
async function createLandmarker(
  model: Uint8Array,
  delegates: readonly Delegate[] = ["GPU", "CPU"],
): Promise<{ landmarker: HandLandmarker; delegate: Delegate }> {
  const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
  let lastError: unknown = new Error("Sin runtime de MediaPipe");
  for (const base of wasmSources()) {
    const fileset = await FilesetResolver.forVisionTasks(base);
    for (const delegate of delegates) {
      try {
        const landmarker = await withTimeout(
          // Una copia por intento: MediaPipe puede quedarse con el buffer que recibe.
          HandLandmarker.createFromOptions(fileset, {
            ...OPTIONS,
            baseOptions: { modelAssetBuffer: model.slice(), delegate },
          }),
          INIT_TIMEOUT_MS,
        );
        return { landmarker, delegate };
      } catch (error) {
        lastError = error;
      }
    }
  }
  throw lastError;
}

/**
 * Prende la cámara frontal y el Hand Landmarker (hasta dos manos) y llama a `onFrame` con
 * cada cuadro nuevo. MediaPipe se carga recién acá (import dinámico): no pesa en la app
 * hasta que alguien prende los gestos.
 */
export async function startHandCamera(
  video: HTMLVideoElement,
  onFrame: (frame: HandFrame) => void,
  onStage: (stage: HandCameraStage) => void = () => {},
): Promise<HandCamera> {
  onStage({ stage: "camera" });
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    throw new HandCameraError(
      name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable",
      { cause: error },
    );
  }
  const stopStream = () => stream.getTracks().forEach((track) => track.stop());

  let model: Uint8Array;
  let current: { landmarker: HandLandmarker; delegate: Delegate };
  try {
    onStage({ stage: "model", progress: 0 });
    model = await fetchModel((progress) => onStage({ stage: "model", progress }));
    onStage({ stage: "starting" });
    current = await createLandmarker(model);
  } catch (error) {
    stopStream();
    console.error("Gestos: no se pudo iniciar MediaPipe", error);
    throw new HandCameraError("model", { cause: error });
  }

  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play().catch(() => undefined);

  let running = true;
  let lastTime = -1;
  let frame = 0;
  let switching = false;

  // Si la GPU falla en plena detección (pasa en algunos Safari), se sigue con la CPU.
  const fallBackToCpu = (error: unknown) => {
    if (switching || current.delegate === "CPU") return;
    switching = true;
    console.warn("Gestos: la GPU falló, sigo con la CPU", error);
    void createLandmarker(model, ["CPU"])
      .then((next) => {
        current.landmarker.close();
        if (running) current = next;
        else next.landmarker.close();
      })
      .catch((cpuError: unknown) => console.error("Gestos: tampoco anda con la CPU", cpuError))
      .finally(() => {
        switching = false;
      });
  };

  const loop = () => {
    if (!running) return;
    if (!switching && video.readyState >= 2 && video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      const t = performance.now();
      try {
        const result = current.landmarker.detectForVideo(video, t);
        onFrame({
          hands: result.landmarks,
          world: result.worldLandmarks ?? [],
          t,
          aspect: aspectOf(video),
        });
      } catch (error) {
        fallBackToCpu(error);
      }
    }
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);

  return {
    video,
    stream,
    stop: () => {
      running = false;
      cancelAnimationFrame(frame);
      if (!switching) current.landmarker.close();
      stopStream();
      video.srcObject = null;
    },
  };
}
