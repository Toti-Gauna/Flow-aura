import type { FaceLandmarker } from "@mediapipe/tasks-vision";

import type { Point } from "@/lib/gestures";

import { wasmSources } from "./hand-camera";

/**
 * Seguimiento de la cara para la vista de sensor y el tutorial: los puntos de la cara (para
 * dibujarla como la ve un sensor de profundidad), hacia dónde mira la cabeza y si abre la
 * boca o parpadea (para mover al avatar). Es el Face Landmarker de MediaPipe, sobre la misma
 * cámara que las manos y con el mismo runtime; se carga recién cuando una vista lo pide y se
 * apaga cuando ya nadie lo usa. No identifica a nadie y nada sale del dispositivo.
 */

/** Modelo de cara oficial de MediaPipe (float16, ~3,7 MB). */
export const FACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export interface FaceFrame {
  /** Puntos de la cara en la imagen (0–1, sin espejar); vacío si no hay cara. */
  landmarks: Point[];
  /** Giro de la cabeza en grados: a los costados, arriba/abajo e inclinada al hombro. */
  yaw: number;
  pitch: number;
  roll: number;
  /** Boca abierta y ojos cerrados, de 0 a 1. */
  jaw: number;
  blink: number;
  /** ms (performance.now) */
  t: number;
}

type Listener = (frame: FaceFrame) => void;

const listeners = new Set<Listener>();
let users = 0;
let stopCurrent: (() => void) | null = null;
let starting: Promise<void> | null = null;

/** Cada cuántos ms se mira la cara (no hace falta en todos los cuadros). */
const INTERVAL_MS = 66;

const degrees = (radians: number) => (radians * 180) / Math.PI;

/** Ángulos de la cabeza a partir de la matriz de transformación (4×4, por columnas). */
export function headAngles(matrix: readonly number[]): {
  yaw: number;
  pitch: number;
  roll: number;
} {
  const m = (row: number, column: number) => matrix[column * 4 + row] ?? 0;
  return {
    yaw: degrees(Math.atan2(m(0, 2), m(2, 2))),
    pitch: degrees(Math.asin(Math.max(-1, Math.min(1, -m(1, 2))))),
    roll: degrees(Math.atan2(m(1, 0), m(1, 1))),
  };
}

async function start(video: HTMLVideoElement): Promise<() => void> {
  const { FaceLandmarker: Landmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  let landmarker: FaceLandmarker | null = null;
  let lastError: unknown = null;
  for (const base of wasmSources()) {
    try {
      const fileset = await FilesetResolver.forVisionTasks(base);
      landmarker = await Landmarker.createFromOptions(fileset, {
        // En CPU: la GPU ya la usa el modelo de manos y la cara no necesita más de 15 cuadros.
        baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: "CPU" },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
      break;
    } catch (error) {
      lastError = error;
    }
  }
  if (!landmarker) throw lastError ?? new Error("Sin modelo de cara");
  const model = landmarker;
  let running = true;
  let handle = 0;
  let last = 0;
  let lastTime = -1;
  const loop = () => {
    if (!running) return;
    const t = performance.now();
    if (t - last >= INTERVAL_MS && video.readyState >= 2 && video.currentTime !== lastTime) {
      last = t;
      lastTime = video.currentTime;
      try {
        const result = model.detectForVideo(video, t);
        const landmarks = result.faceLandmarks[0] ?? [];
        const shapes = result.faceBlendshapes[0]?.categories ?? [];
        const shape = (name: string) =>
          shapes.find((item) => item.categoryName === name)?.score ?? 0;
        const matrix = result.facialTransformationMatrixes[0]?.data;
        const angles = matrix ? headAngles(matrix) : { yaw: 0, pitch: 0, roll: 0 };
        const frame: FaceFrame = {
          landmarks,
          ...angles,
          jaw: shape("jawOpen"),
          blink: (shape("eyeBlinkLeft") + shape("eyeBlinkRight")) / 2,
          t,
        };
        listeners.forEach((listener) => listener(frame));
      } catch (error) {
        console.warn("Sensor: el modelo de cara falló", error);
        running = false;
      }
    }
    handle = requestAnimationFrame(loop);
  };
  handle = requestAnimationFrame(loop);
  return () => {
    running = false;
    cancelAnimationFrame(handle);
    model.close();
  };
}

/**
 * Empieza a seguir la cara en ese video (si no lo estaba haciendo ya) y llama a `listener`
 * con cada medición. Devuelve cómo dejar de escuchar; cuando no queda nadie, se apaga. Si el
 * modelo no carga, no pasa nada: la vista queda sin la cara.
 */
export function watchFace(video: HTMLVideoElement, listener: Listener): () => void {
  listeners.add(listener);
  users++;
  if (!stopCurrent && !starting) {
    starting = start(video)
      .then((stop) => {
        // Si mientras cargaba se fueron todos, se apaga enseguida.
        if (users === 0) stop();
        else stopCurrent = stop;
      })
      .catch((error: unknown) => console.warn("Sensor: sin modelo de cara", error))
      .finally(() => {
        starting = null;
      });
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    listeners.delete(listener);
    users = Math.max(0, users - 1);
    if (users === 0) {
      stopCurrent?.();
      stopCurrent = null;
    }
  };
}
