"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  loadFaceEngine,
  type FaceDetection,
  type FaceEngine,
  type FaceEngineStage,
} from "./face-engine";
import { useCameraStream, type CameraStream } from "./use-camera-stream";

/**
 * Lo que necesitan el desbloqueo y el registro de la cara: la cámara, el motor (librería +
 * modelos, con su avance) y el `<video>` que mira el detector.
 */
export interface FaceSensor {
  camera: CameraStream;
  engine: FaceEngine | null;
  /** Etapa de la carga del motor (`null` antes de empezar o ya cargado). */
  stage: FaceEngineStage | null;
  /** El motor no se pudo cargar. */
  engineFailed: boolean;
  /** Cámara y motor listos. */
  ready: boolean;
  /** Vuelve a intentar lo que falló (la cámara, el motor o los dos). */
  retry: () => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

interface EngineState {
  attempt: number;
  engine: FaceEngine | null;
  stage: FaceEngineStage | null;
  failed: boolean;
}

export function useFaceSensor(enabled = true): FaceSensor {
  const camera = useCameraStream(enabled);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<EngineState>({
    attempt: -1,
    engine: null,
    stage: null,
    failed: false,
  });

  // El motor se baja recién con la cámara andando: sin cámara o sin permiso no hay nada que
  // reconocer, y son varios MB.
  const wanted = enabled && camera.status === "ready";

  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    const update = (patch: Partial<EngineState>) => {
      if (cancelled) return;
      setLoaded((current) => ({
        ...(current.attempt === attempt ? current : { engine: null, stage: null, failed: false }),
        attempt,
        ...patch,
      }));
    };
    loadFaceEngine((stage) => update({ stage })).then(
      (engine) => update({ engine, stage: null }),
      (error: unknown) => {
        // Sin datos de la persona: solo el motivo técnico.
        console.error("Rostro: no se pudo iniciar el reconocimiento", error);
        update({ failed: true, stage: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [wanted, attempt]);

  // Lo cargado en un intento anterior no cuenta.
  const current = loaded.attempt === attempt ? loaded : null;
  const engine = enabled ? (current?.engine ?? null) : null;
  const engineFailed = current?.failed ?? false;
  const cameraRetry = camera.retry;
  const cameraFailed = camera.error !== null;

  const retry = useCallback(() => {
    if (cameraFailed) cameraRetry();
    if (engineFailed) setAttempt((value) => value + 1);
  }, [cameraFailed, cameraRetry, engineFailed]);

  return {
    camera,
    engine,
    stage: current?.stage ?? null,
    engineFailed,
    ready: engine !== null && camera.status === "ready",
    retry,
    videoRef,
  };
}

/** Tiempo mínimo entre dos detecciones (ms): hasta ~15 por segundo. */
const MIN_INTERVAL_MS = 66;

/**
 * Detecta en cada cuadro de la cámara, de a uno por vez, y llama a `onFrame` con lo que vio
 * (`null`: ninguna cara). Devuelve cómo frenarlo. Un error del detector cuenta como "no vi
 * nada": nunca como una coincidencia.
 */
export function startFaceLoop(
  video: () => HTMLVideoElement | null,
  engine: FaceEngine,
  onFrame: (detection: FaceDetection | null, now: number, video: HTMLVideoElement) => void,
): () => void {
  let running = true;
  let timer = 0;
  let last = 0;

  const tick = async () => {
    if (!running) return;
    const element = video();
    if (element && element.readyState >= 2 && element.videoWidth > 0) {
      let detection: FaceDetection | null = null;
      try {
        detection = await engine.detect(element);
      } catch {
        detection = null;
      }
      if (!running) return;
      last = performance.now();
      onFrame(detection, last, element);
    }
    if (!running) return;
    const wait = Math.max(0, MIN_INTERVAL_MS - (performance.now() - last));
    timer = window.setTimeout(() => void tick(), Math.max(wait, 16));
  };
  void tick();

  return () => {
    running = false;
    window.clearTimeout(timer);
  };
}
