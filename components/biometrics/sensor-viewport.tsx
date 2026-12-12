"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * La imagen de la cámara con aspecto de sensor infrarrojo (`sensor-ir` en globals.css),
 * espejada como un espejo, con un dibujo encima: el rectángulo de lo detectado como cuatro
 * esquinas, puntos (los 68 de la cara, los 21 de una mano), una línea de estado y un anillo
 * de avance. La usan el desbloqueo con la cara y la contraseña con señas.
 *
 * Coordenadas: `box`, `points` y `segments` van de 0 a 1 sobre la imagen de la cámara SIN
 * espejar (como las entregan face-api y MediaPipe). El dibujo se espeja y se recorta igual
 * que el video, así siempre coinciden. `children` va encima, sin espejar.
 */

export type SensorTone = "neutral" | "ok" | "warn" | "error";

export interface SensorBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SensorPoint {
  x: number;
  y: number;
}

export interface SensorViewportProps {
  /** La imagen de la cámara (`useCameraStream`). Sin imagen se ve la grilla del sensor. */
  stream: MediaStream | null;
  /** Línea de estado, en mayúsculas monoespaciadas ("ROSTRO DETECTADO"). */
  status?: ReactNode;
  /** Color del estado y del dibujo. */
  tone?: SensorTone;
  /** Avance de 0 a 1 para el anillo. `null` o sin valor: no se muestra. */
  progress?: number | null;
  /** El anillo gira (cargando) en vez de mostrar un avance. */
  busy?: boolean;
  /** Rectángulo de lo detectado: se dibuja como cuatro esquinas. */
  box?: SensorBox | null;
  /** Puntos detectados. */
  points?: readonly SensorPoint[] | null;
  /** Pares de índices de `points` a unir con una línea (el esqueleto de una mano). */
  segments?: readonly (readonly [number, number])[];
  /** Espejar la imagen y el dibujo (por defecto, sí: como un espejo). */
  mirrored?: boolean;
  /** Etiqueta chica de arriba a la izquierda ("SENSOR IR"). */
  label?: ReactNode;
  /** El `<video>`: para pasárselo al detector. */
  videoRef?: Ref<HTMLVideoElement>;
  /** Capa propia encima de todo (guías, flechas), sin espejar. */
  children?: ReactNode;
  className?: string;
}

const TONE_COLOR: Record<SensorTone, string> = {
  neutral: "#d8fff7",
  ok: "#00ddb3",
  warn: "#fbbf24",
  error: "#ff6b81",
};

const RING_RADIUS = 15;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/** Las cuatro esquinas de un rectángulo, como un solo trazo. */
function cornerPath(x: number, y: number, width: number, height: number): string {
  const arm = Math.min(width, height) * 0.22;
  const right = x + width;
  const bottom = y + height;
  return [
    `M${x} ${y + arm}V${y}H${x + arm}`,
    `M${right - arm} ${y}H${right}V${y + arm}`,
    `M${right} ${bottom - arm}V${bottom}H${right - arm}`,
    `M${x + arm} ${bottom}H${x}V${bottom - arm}`,
  ].join("");
}

export function SensorViewport({
  stream,
  status,
  tone = "neutral",
  progress,
  busy = false,
  box,
  points,
  segments,
  mirrored = true,
  label,
  videoRef,
  children,
  className,
}: SensorViewportProps) {
  const localRef = useRef<HTMLVideoElement | null>(null);
  const setVideo = useCallback(
    (node: HTMLVideoElement | null) => {
      localRef.current = node;
      assignRef(videoRef, node);
    },
    [videoRef],
  );
  // Tamaño real de la imagen: el dibujo usa el mismo recorte que el video (object-cover).
  const [size, setSize] = useState({ width: 640, height: 480 });

  useEffect(() => {
    const video = localRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    return () => {
      video.srcObject = null;
    };
  }, [stream]);

  const onResize = () => {
    const video = localRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    setSize((current) =>
      current.width === video.videoWidth && current.height === video.videoHeight
        ? current
        : { width: video.videoWidth, height: video.videoHeight },
    );
  };

  const { width, height } = size;
  const color = TONE_COLOR[tone];
  const unit = Math.min(width, height) / 100;
  const showRing = busy || typeof progress === "number";
  const ratio = Math.min(1, Math.max(0, progress ?? 0));

  return (
    <div
      className={cn(
        "sensor-ir relative aspect-[4/3] w-full rounded-2xl ring-1 ring-brand-teal/25",
        className,
      )}
      data-tone={tone}
    >
      {stream ? (
        <video
          ref={setVideo}
          muted
          playsInline
          aria-hidden
          onLoadedMetadata={onResize}
          onResize={onResize}
          className={cn(
            "sensor-ir-feed absolute inset-0 size-full object-cover",
            mirrored && "-scale-x-100",
          )}
        />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 [background-image:radial-gradient(75%_70%_at_50%_50%,rgb(0_221_179/0.16),transparent_70%),linear-gradient(rgb(0_221_179/0.08)_1px,transparent_1px),linear-gradient(90deg,rgb(0_221_179/0.08)_1px,transparent_1px)] [background-size:100%_100%,24px_24px,24px_24px]"
        />
      )}

      <svg
        aria-hidden
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        className={cn("absolute inset-0 size-full", mirrored && "-scale-x-100")}
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {points && segments && (
          <g strokeWidth={unit * 0.5} opacity={0.75}>
            {segments.map(([from, to]) => {
              const a = points[from];
              const b = points[to];
              if (!a || !b) return null;
              return (
                <line
                  key={`${from}-${to}`}
                  x1={a.x * width}
                  y1={a.y * height}
                  x2={b.x * width}
                  y2={b.y * height}
                />
              );
            })}
          </g>
        )}
        {points && (
          <g fill={color} stroke="none" opacity={0.9}>
            {points.map((point, index) => (
              <circle key={index} cx={point.x * width} cy={point.y * height} r={unit * 0.55} />
            ))}
          </g>
        )}
        {box && (
          <path
            d={cornerPath(box.x * width, box.y * height, box.width * width, box.height * height)}
            strokeWidth={unit * 0.9}
            style={{ filter: `drop-shadow(0 0 ${unit * 1.2}px ${color})` }}
          />
        )}
      </svg>

      {children}

      {label && (
        <p className="absolute top-3 left-3 flex items-center gap-1.5 font-mono text-[0.625rem] leading-none font-medium tracking-[0.2em] text-white/75 uppercase">
          <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-brand-teal" />
          {label}
        </p>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-linear-to-t from-black/75 to-transparent p-3 pt-8">
        <p
          role="status"
          aria-live="polite"
          className="min-h-4 font-mono text-[0.6875rem] leading-tight font-semibold tracking-[0.18em] text-balance uppercase tv:text-caption"
          style={{ color }}
        >
          {status}
        </p>
        {showRing && (
          <svg
            aria-hidden
            viewBox="0 0 36 36"
            className={cn("size-9 shrink-0 -rotate-90 tv:size-12", busy && "animate-spin")}
            fill="none"
          >
            <circle
              cx="18"
              cy="18"
              r={RING_RADIUS}
              stroke="rgb(255 255 255 / 0.18)"
              strokeWidth="3"
            />
            <circle
              cx="18"
              cy="18"
              r={RING_RADIUS}
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={RING_LENGTH}
              strokeDashoffset={RING_LENGTH * (1 - (busy ? 0.28 : ratio))}
              className="transition-[stroke-dashoffset] duration-200 ease-out"
            />
          </svg>
        )}
      </div>
    </div>
  );
}
