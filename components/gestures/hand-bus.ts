import { useSyncExternalStore } from "react";

import type { HandFrame } from "./hand-camera";

/**
 * Lo que comparten el control por gestos (dueño de la cámara y del modelo) y otras vistas
 * que usan las manos: la bienvenida, el sandbox. Una sola cámara para todos: el control la
 * prende y publica cada cuadro acá; las demás vistas se suscriben, muestran la imagen y
 * pueden pedir que se prenda o "tomar" las manos (mientras las usan, no navegan).
 */

type FrameListener = (frame: HandFrame) => void;
const frameListeners = new Set<FrameListener>();

/** Recibe cada cuadro de la cámara (manos en la imagen y en 3D). Devuelve cómo desuscribirse. */
export function onHandFrame(listener: FrameListener): () => void {
  frameListeners.add(listener);
  return () => frameListeners.delete(listener);
}

export function emitHandFrame(frame: HandFrame): void {
  frameListeners.forEach((listener) => listener(frame));
}

export type CameraStatus = "off" | "loading" | "on";

interface CameraState {
  status: CameraStatus;
  stream: MediaStream | null;
  /** Una vista tiene las manos tomadas (el sandbox): los gestos no navegan. */
  captured: boolean;
}

let state: CameraState = { status: "off", stream: null, captured: false };
const OFF: CameraState = state;
const listeners = new Set<() => void>();
let captures = 0;

function update(patch: Partial<CameraState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setCameraState(status: CameraStatus, stream: MediaStream | null): void {
  update({ status, stream });
}

export function cameraState(): CameraState {
  return state;
}

/** Estado de la cámara (y su imagen) para cualquier vista. */
export function useCamera(): CameraState {
  return useSyncExternalStore(subscribe, cameraState, () => OFF);
}

type Controller = { start: () => void; stop: () => void };
let controller: Controller | null = null;

/** El control por gestos se registra para que otras vistas puedan prender o apagar la cámara. */
export function registerCameraController(next: Controller): () => void {
  controller = next;
  return () => {
    if (controller === next) controller = null;
  };
}

/** Pide prender la cámara (y el modelo). `false` si no hay control por gestos montado. */
export function requestCamera(): boolean {
  if (!controller) return false;
  controller.start();
  return true;
}

export function releaseCamera(): void {
  controller?.stop();
}

/**
 * Toma las manos: mientras dure, los gestos no navegan ni mueven el foco y el panel se
 * esconde (la vista que las tomó las usa a su manera). Devuelve cómo soltarlas.
 */
export function captureHands(): () => void {
  captures++;
  update({ captured: true });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    captures = Math.max(0, captures - 1);
    update({ captured: captures > 0 });
  };
}
