"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { onHandFrame, useCamera } from "./hand-bus";
import { drawHands } from "./hand-overlay";

/** Ancho del dibujo de las manos (el alto sale de la imagen de la cámara). */
const CANVAS_WIDTH = 960;

export interface CameraViewProps {
  /** Mostrar la imagen de la cámara (si no, solo el dibujo de las manos sobre la grilla). */
  showVideo?: boolean;
  /** Dibujar el esqueleto de las manos encima. */
  skeleton?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * La imagen de la cámara con las manos dibujadas encima, espejada como un espejo. Usa la
 * cámara que ya prendió el control por gestos (no abre otra): la misma imagen en otro
 * `<video>` y los cuadros que publica el control. La imagen no sale del dispositivo.
 */
export function CameraView({
  showVideo = true,
  skeleton = true,
  className,
  children,
}: CameraViewProps) {
  const { stream } = useCamera();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream || !showVideo) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    return () => {
      video.srcObject = null;
    };
  }, [stream, showVideo]);

  useEffect(() => {
    if (!skeleton) return;
    return onHandFrame(({ hands, t, aspect }) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      const height = Math.round(CANVAS_WIDTH / aspect);
      if (canvas.width !== CANVAS_WIDTH || canvas.height !== height) {
        canvas.width = CANVAS_WIDTH;
        canvas.height = height;
      }
      drawHands(ctx, hands, t);
    });
  }, [skeleton]);

  return (
    <div className={cn("relative overflow-hidden bg-[#040a0b]", className)}>
      {showVideo ? (
        <video
          ref={videoRef}
          muted
          playsInline
          aria-hidden
          className="absolute inset-0 size-full [transform:scaleX(-1)] object-cover"
        />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 [background-image:radial-gradient(75%_70%_at_50%_50%,rgb(0_221_179/0.14),transparent_70%),linear-gradient(rgb(0_221_179/0.07)_1px,transparent_1px),linear-gradient(90deg,rgb(0_221_179/0.07)_1px,transparent_1px)] [background-size:100%_100%,24px_24px,24px_24px]"
        />
      )}
      {skeleton && (
        <canvas
          ref={canvasRef}
          aria-hidden
          className="absolute inset-0 size-full [transform:scaleX(-1)] object-cover"
        />
      )}
      {children}
    </div>
  );
}
