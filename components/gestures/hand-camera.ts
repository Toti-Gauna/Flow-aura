import type { HandLandmarker } from "@mediapipe/tasks-vision";

import type { HandLandmarks } from "@/lib/gestures";

/** Modelo de manos oficial de MediaPipe (float16, ~7,8 MB). */
export const HAND_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

/** Runtime WASM servido por el propio sitio (lo copia scripts/copy-mediapipe.mjs). */
export function wasmBase(): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/mediapipe/wasm`;
}

export interface HandFrame {
  hands: HandLandmarks[];
  /** ms (performance.now) */
  t: number;
}

export interface HandCamera {
  video: HTMLVideoElement;
  stop: () => void;
}

export type CameraError = "denied" | "unavailable" | "model";

export class HandCameraError extends Error {
  constructor(readonly reason: CameraError) {
    super(reason);
  }
}

/**
 * Prende la cámara frontal y el Hand Landmarker (hasta dos manos) y llama a `onFrame` con
 * cada cuadro nuevo. MediaPipe se carga recién acá (import dinámico): no pesa en la app
 * hasta que alguien prende los gestos.
 */
export async function startHandCamera(
  video: HTMLVideoElement,
  onFrame: (frame: HandFrame) => void,
): Promise<HandCamera> {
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
    );
  }
  const stopStream = () => stream.getTracks().forEach((track) => track.stop());

  let landmarker: HandLandmarker;
  try {
    const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(wasmBase());
    const create = (delegate: "GPU" | "CPU") =>
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.6,
        minTrackingConfidence: 0.5,
      });
    // Sin WebGL (algunas TVs, navegadores sin GPU), la CPU alcanza para dos manos.
    landmarker = await create("GPU").catch(() => create("CPU"));
  } catch {
    stopStream();
    throw new HandCameraError("model");
  }

  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play().catch(() => undefined);

  let running = true;
  let lastTime = -1;
  let frame = 0;
  const loop = () => {
    if (!running) return;
    if (video.readyState >= 2 && video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      const t = performance.now();
      const result = landmarker.detectForVideo(video, t);
      onFrame({ hands: result.landmarks, t });
    }
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);

  return {
    video,
    stop: () => {
      running = false;
      cancelAnimationFrame(frame);
      landmarker.close();
      stopStream();
      video.srcObject = null;
    },
  };
}
