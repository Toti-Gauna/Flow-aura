"use client";

import { useCallback, useEffect, useState } from "react";

import { useCamera } from "@/components/gestures/hand-bus";

/**
 * Una imagen de cámara para el desbloqueo (la cara, las señas). Si el control por gestos ya
 * tiene la cámara prendida, usa esa misma imagen (no abre otra ni la apaga al salir); si no,
 * abre la cámara frontal a 640×480 y la apaga al desmontar. La imagen no sale del dispositivo.
 */

export type CameraStreamStatus =
  /** No se pidió (`enabled` en `false`). */
  | "idle"
  /** Pidiendo permiso o esperando la cámara. */
  | "starting"
  | "ready"
  /** La persona (o el navegador) no dio permiso. */
  | "denied"
  /** No hay cámara, está ocupada o la página no puede usarla. */
  | "unavailable";

export interface CameraStream {
  stream: MediaStream | null;
  status: CameraStreamStatus;
  /** El motivo cuando no se pudo: `denied` o `unavailable`. */
  error: "denied" | "unavailable" | null;
  /** La imagen es la del control por gestos (compartida). */
  shared: boolean;
  /** Vuelve a pedir la cámara después de un error. */
  retry: () => void;
}

interface OwnCamera {
  stream: MediaStream | null;
  status: Exclude<CameraStreamStatus, "idle">;
}

const STARTING: OwnCamera = { stream: null, status: "starting" };

export function useCameraStream(enabled = true): CameraStream {
  const gestures = useCamera();
  const sharedStream =
    enabled && gestures.status === "on" && gestures.stream?.active ? gestures.stream : null;
  const [own, setOwn] = useState<OwnCamera>(STARTING);
  const [attempt, setAttempt] = useState(0);
  const needsOwn = enabled && !sharedStream;

  useEffect(() => {
    if (!needsOwn) return;
    let cancelled = false;
    let opened: MediaStream | null = null;
    const stop = () => opened?.getTracks().forEach((track) => track.stop());
    const onEnded = () => {
      if (!cancelled) setOwn({ stream: null, status: "unavailable" });
    };

    const open = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setOwn({ stream: null, status: "unavailable" });
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        opened = stream;
        if (cancelled) {
          stop();
          return;
        }
        stream.getVideoTracks().forEach((track) => track.addEventListener("ended", onEnded));
        setOwn({ stream, status: "ready" });
      } catch (error) {
        if (cancelled) return;
        const name = error instanceof DOMException ? error.name : "";
        setOwn({
          stream: null,
          status: name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable",
        });
      }
    };
    void open();

    return () => {
      cancelled = true;
      opened?.getVideoTracks().forEach((track) => track.removeEventListener("ended", onEnded));
      stop();
      setOwn(STARTING);
    };
  }, [needsOwn, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  if (!enabled) return { stream: null, status: "idle", error: null, shared: false, retry };
  if (sharedStream) {
    return { stream: sharedStream, status: "ready", error: null, shared: true, retry };
  }
  return {
    stream: own.stream,
    status: own.status,
    error: own.status === "denied" || own.status === "unavailable" ? own.status : null,
    shared: false,
    retry,
  };
}
