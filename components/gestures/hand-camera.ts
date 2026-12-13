import type {
  GestureRecognizer,
  HandLandmarker,
  HandLandmarkerOptions,
} from "@mediapipe/tasks-vision";

import type { HandLandmarks, ModelGesture } from "@/lib/gestures";

/** Versión de `@mediapipe/tasks-vision` (la del CDN de respaldo tiene que ser la misma). */
export const MEDIAPIPE_VERSION = "1.3.0";

/** Modelo de manos oficial de MediaPipe (float16, ~7,8 MB): el respaldo, solo los puntos. */
export const HAND_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

/**
 * Gesture Recognizer oficial de MediaPipe (float16, ~8,4 MB): los mismos puntos de la mano
 * y, además, una red que clasifica el gesto (puño, palma, índice…). Es el que se usa; si no
 * baja o no arranca, quedan los puntos solos y las poses salen de la geometría.
 */
export const GESTURE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";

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
  /** Lo que dice la red de gestos de cada mano (en el mismo orden); vacío sin esa red. */
  gestures: (ModelGesture | undefined)[];
  /** `true` si la mano es la derecha de la persona (en el mismo orden). */
  right: boolean[];
  /** ms (performance.now) */
  t: number;
  /** Ancho/alto de la imagen de la cámara. */
  aspect: number;
}

export interface HandCamera {
  video: HTMLVideoElement;
  /** Qué quedó andando: la red de gestos o, de respaldo, solo los puntos de la mano. */
  engine: HandEngineKind;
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
async function fetchModel(
  url: string,
  onProgress: (progress: number | null) => void,
): Promise<Uint8Array> {
  const response = await fetch(url);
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

/** Con qué se reconocen las manos: la red de gestos completa o solo los puntos. */
export type HandEngineKind = "gestures" | "landmarks";

interface Engine {
  kind: HandEngineKind;
  delegate: Delegate;
  detect: (video: HTMLVideoElement, t: number) => Omit<HandFrame, "t" | "aspect">;
  close: () => void;
}

interface Category {
  categoryName: string;
  score: number;
}

const isRight = (handedness: Category[] | undefined) =>
  // MediaPipe supone la imagen espejada: su "Left" es la mano derecha de la persona.
  handedness?.[0]?.categoryName === "Left";

function wrapRecognizer(recognizer: GestureRecognizer, delegate: Delegate): Engine {
  return {
    kind: "gestures",
    delegate,
    detect: (video, t) => {
      const result = recognizer.recognizeForVideo(video, t);
      return {
        hands: result.landmarks,
        world: result.worldLandmarks ?? [],
        gestures: (result.gestures ?? []).map((list) => {
          const top = list[0];
          return top ? { name: top.categoryName, score: top.score } : undefined;
        }),
        right: (result.handedness ?? []).map(isRight),
      };
    },
    close: () => recognizer.close(),
  };
}

function wrapLandmarker(landmarker: HandLandmarker, delegate: Delegate): Engine {
  return {
    kind: "landmarks",
    delegate,
    detect: (video, t) => {
      const result = landmarker.detectForVideo(video, t);
      return {
        hands: result.landmarks,
        world: result.worldLandmarks ?? [],
        gestures: [],
        right: (result.handedness ?? []).map(isRight),
      };
    },
    close: () => landmarker.close(),
  };
}

/**
 * Crea el reconocedor probando cada runtime con GPU y después con CPU. Sin WebGL (algunas
 * TVs) o con una GPU que no responde (Safari de iOS, a veces), la CPU alcanza para dos manos.
 */
async function createEngine(
  kind: HandEngineKind,
  model: Uint8Array,
  delegates: readonly Delegate[] = ["GPU", "CPU"],
): Promise<Engine> {
  const { FilesetResolver, GestureRecognizer, HandLandmarker } =
    await import("@mediapipe/tasks-vision");
  let lastError: unknown = new Error("Sin runtime de MediaPipe");
  for (const base of wasmSources()) {
    const fileset = await FilesetResolver.forVisionTasks(base);
    for (const delegate of delegates) {
      // Una copia por intento: MediaPipe puede quedarse con el buffer que recibe.
      const options = { ...OPTIONS, baseOptions: { modelAssetBuffer: model.slice(), delegate } };
      try {
        return kind === "gestures"
          ? wrapRecognizer(
              await withTimeout(
                GestureRecognizer.createFromOptions(fileset, options),
                INIT_TIMEOUT_MS,
              ),
              delegate,
            )
          : wrapLandmarker(
              await withTimeout(
                HandLandmarker.createFromOptions(fileset, options),
                INIT_TIMEOUT_MS,
              ),
              delegate,
            );
      } catch (error) {
        lastError = error;
      }
    }
  }
  throw lastError;
}

export interface HandDetector {
  engine: HandEngineKind;
  stop: () => void;
}

/**
 * El reconocedor de manos sobre un `<video>` que ya tiene (o va a tener) imagen: carga el
 * modelo y llama a `onFrame` con cada cuadro nuevo. No toca la cámara: quien lo llama la
 * prende y la apaga (la contraseña con señas lo usa con su propia imagen).
 */
export async function startHandDetector(
  video: HTMLVideoElement,
  onFrame: (frame: HandFrame) => void,
  onStage: (stage: HandCameraStage) => void = () => {},
): Promise<HandDetector> {
  let model: Uint8Array;
  let current: Engine;
  try {
    onStage({ stage: "model", progress: 0 });
    const report = (progress: number | null) => onStage({ stage: "model", progress });
    try {
      model = await fetchModel(GESTURE_MODEL_URL, report);
      onStage({ stage: "starting" });
      current = await createEngine("gestures", model);
    } catch (error) {
      // Sin la red de gestos se sigue con los puntos solos: las poses salen de la geometría.
      console.warn("Gestos: sin la red de gestos, sigo con los puntos de la mano", error);
      onStage({ stage: "model", progress: 0 });
      model = await fetchModel(HAND_MODEL_URL, report);
      onStage({ stage: "starting" });
      current = await createEngine("landmarks", model);
    }
  } catch (error) {
    console.error("Gestos: no se pudo iniciar MediaPipe", error);
    throw new HandCameraError("model", { cause: error });
  }

  let running = true;
  let lastTime = -1;
  let frame = 0;
  let switching = false;

  // Si la GPU falla en plena detección (pasa en algunos Safari), se sigue con la CPU.
  const fallBackToCpu = (error: unknown) => {
    if (switching || current.delegate === "CPU") return;
    switching = true;
    console.warn("Gestos: la GPU falló, sigo con la CPU", error);
    void createEngine(current.kind, model, ["CPU"])
      .then((next) => {
        current.close();
        if (running) current = next;
        else next.close();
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
        onFrame({ ...current.detect(video, t), t, aspect: aspectOf(video) });
      } catch (error) {
        fallBackToCpu(error);
      }
    }
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);

  return {
    engine: current.kind,
    stop: () => {
      running = false;
      cancelAnimationFrame(frame);
      if (!switching) current.close();
    },
  };
}

/**
 * Prende la cámara frontal y el reconocedor de manos (hasta dos) y llama a `onFrame` con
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

  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  let detector: HandDetector;
  try {
    detector = await startHandDetector(video, onFrame, onStage);
  } catch (error) {
    stopStream();
    video.srcObject = null;
    throw error;
  }
  await video.play().catch(() => undefined);

  return {
    video,
    engine: detector.engine,
    stream,
    stop: () => {
      detector.stop();
      stopStream();
      video.srcObject = null;
    },
  };
}
