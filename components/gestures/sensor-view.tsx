"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { HAND_CONNECTIONS, handSize, type HandLandmarks, type Point } from "@/lib/gestures";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { watchFace, type FaceFrame } from "./face-tracker";
import { onHandFrame, useCamera } from "./hand-bus";

const copy = defineCopy({
  es: {
    sensor: "SENSOR · IR",
    face: "ROSTRO",
    hands: "MANOS",
    yes: "DETECTADO",
    no: "BUSCANDO",
    right: "MANO DER.",
    left: "MANO IZQ.",
    ok: "Posición perfecta",
    closer: "Acercate un poco",
    farther: "Alejate un poco",
    dark: "Hay poca luz: prendé una luz de frente",
    show: "Mostrá una mano",
    centre: "Ponete en el centro del cuadro",
  },
  en: {
    sensor: "SENSOR · IR",
    face: "FACE",
    hands: "HANDS",
    yes: "DETECTED",
    no: "SEARCHING",
    right: "RIGHT HAND",
    left: "LEFT HAND",
    ok: "Perfect position",
    closer: "Come a little closer",
    farther: "Step back a little",
    dark: "It's dark: turn on a light in front of you",
    show: "Show a hand",
    centre: "Move to the centre of the frame",
  },
});

/** Ancho del dibujo (el alto sale de la imagen de la cámara). */
const CANVAS_WIDTH = 960;
const IR = "#c9fff4";
const IR_STRONG = "#ffffff";
const HOT = "#ffb86b";

/** Tamaño de la mano (en lados cortos de la imagen) desde el que está demasiado lejos o cerca. */
export const HAND_RANGE = { far: 0.055, near: 0.3 } as const;

export type SensorAdvice = "ok" | "closer" | "farther" | "dark" | "show" | "centre";

/**
 * Qué decirle a la persona para que el sensor la vea bien, como la guía de un sensor de
 * consola: luz, distancia y lugar en el cuadro. `size` es el tamaño de la mano principal en
 * lados cortos de la imagen (0 sin mano); `faceX`, el centro de la cara (0–1) si se ve.
 */
export function sensorAdvice(input: {
  size: number;
  luma: number | null;
  faceX: number | null;
}): SensorAdvice {
  if (input.luma !== null && input.luma < 0.16) return "dark";
  if (input.faceX !== null && (input.faceX < 0.2 || input.faceX > 0.8)) return "centre";
  if (input.size === 0) return "show";
  if (input.size < HAND_RANGE.far) return "closer";
  if (input.size > HAND_RANGE.near) return "farther";
  return "ok";
}

export interface SensorViewProps {
  /** Seguir la cara y dibujarla (baja el modelo de cara la primera vez). */
  face?: boolean;
  /** Mostrar las lecturas (rostro, manos) y la guía de posición. */
  hud?: boolean;
  /** Recibe cada medición de la cara (para mover un avatar, por ejemplo). */
  onFace?: (frame: FaceFrame) => void;
  className?: string;
  children?: ReactNode;
}

interface Readout {
  face: boolean;
  hands: number;
  advice: SensorAdvice;
}

/**
 * La cámara como la ve un sensor de profundidad: la imagen en infrarrojo, la cara como una
 * malla de puntos, las manos con su esqueleto y un cartel con lo que detecta y cómo ubicarse.
 * Usa la cámara que ya prendió el control por gestos. Nada sale del dispositivo.
 */
export function SensorView({
  face = true,
  hud = true,
  onFace,
  className,
  children,
}: SensorViewProps) {
  const { stream } = useCamera();
  const t = copy[useLocale()];
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [readout, setReadout] = useState<Readout>({ face: false, hands: 0, advice: "show" });
  const onFaceRef = useRef(onFace);
  useEffect(() => {
    onFaceRef.current = onFace;
  });

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    return () => {
      video.srcObject = null;
    };
  }, [stream]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !stream) return;
    let faceFrame: FaceFrame | null = null;
    let luma: number | null = null;
    let lumaAt = 0;
    let shown = "";
    const probe = document.createElement("canvas");
    probe.width = 16;
    probe.height = 12;
    const probeCtx = probe.getContext("2d", { willReadFrequently: true });

    const stopFace = face
      ? watchFace(video, (frame) => {
          faceFrame = frame;
          onFaceRef.current?.(frame);
        })
      : null;

    const stopHands = onHandFrame(({ hands, right, t: now, aspect }) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const height = Math.round(CANVAS_WIDTH / aspect);
      if (canvas.width !== CANVAS_WIDTH || canvas.height !== height) {
        canvas.width = CANVAS_WIDTH;
        canvas.height = height;
      }
      // Cada segundo, cuánta luz hay (promedio de una miniatura de la imagen).
      if (probeCtx && now - lumaAt > 1000 && video.readyState >= 2) {
        lumaAt = now;
        try {
          probeCtx.drawImage(video, 0, 0, probe.width, probe.height);
          const { data } = probeCtx.getImageData(0, 0, probe.width, probe.height);
          let sum = 0;
          for (let i = 0; i < data.length; i += 4) {
            sum +=
              0.2126 * (data[i] ?? 0) + 0.7152 * (data[i + 1] ?? 0) + 0.0722 * (data[i + 2] ?? 0);
          }
          luma = sum / (data.length / 4) / 255;
        } catch {
          luma = null;
        }
      }
      // Una cara vieja (el modelo se quedó sin verla) no se dibuja.
      const current = faceFrame && now - faceFrame.t < 600 ? faceFrame : null;
      const seen = current !== null && current.landmarks.length > 0;
      drawSensor(ctx, hands, right, seen ? current.landmarks : [], now, {
        right: t.right,
        left: t.left,
        face: t.face,
      });

      const short = Math.min(1, aspect);
      const size = hands.reduce((max, hand) => Math.max(max, handSize(hand) * short), 0);
      const faceX = seen
        ? current.landmarks.reduce((sum, point) => sum + point.x, 0) / current.landmarks.length
        : null;
      const advice = sensorAdvice({ size, luma, faceX });
      const key = `${seen}:${hands.length}:${advice}`;
      if (key !== shown) {
        shown = key;
        setReadout({ face: seen, hands: hands.length, advice });
      }
    });
    return () => {
      stopHands();
      stopFace?.();
    };
  }, [stream, face, t.right, t.left, t.face]);

  const good = readout.advice === "ok";
  return (
    <div className={cn("sensor-ir", className)}>
      <video
        ref={videoRef}
        muted
        playsInline
        aria-hidden
        className="sensor-ir-feed absolute inset-0 size-full [transform:scaleX(-1)] object-cover"
      />
      {/* Sin espejar por CSS: el dibujo espeja las coordenadas y los carteles se leen bien. */}
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full object-cover" />
      {hud && (
        <>
          <div
            aria-hidden
            className="absolute top-3 left-3 flex flex-col gap-1 font-mono text-[0.6875rem] leading-none tracking-[0.14em] text-[#c9fff4]"
          >
            <span className="flex items-center gap-1.5 text-white">
              <span className="size-1.5 animate-pulse rounded-full bg-[#ff5d6c]" />
              {t.sensor}
            </span>
            {face && (
              <span className={cn(!readout.face && "opacity-60")}>
                {t.face} · {readout.face ? t.yes : t.no}
              </span>
            )}
            <span className={cn(readout.hands === 0 && "opacity-60")}>
              {t.hands} · {readout.hands === 0 ? t.no : `${readout.hands} · ${t.yes}`}
            </span>
          </div>
          <p
            role="status"
            className={cn(
              "absolute bottom-3 left-1/2 max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full px-4 py-1.5 text-center text-caption font-semibold backdrop-blur-md",
              good
                ? "bg-brand-teal/20 text-white ring-1 ring-brand-teal/60"
                : "bg-black/55 text-amber-100 ring-1 ring-amber-200/40",
            )}
          >
            {t[readout.advice]}
          </p>
        </>
      )}
      {children}
    </div>
  );
}

/** Puntos de la cara que se dibujan (uno de cada tres: la malla se lee y no pesa). */
const FACE_STEP = 3;

/** Dibuja la cara y las manos como las ve el sensor. Espeja la x: se ve como un espejo. */
function drawSensor(
  ctx: CanvasRenderingContext2D,
  hands: readonly HandLandmarks[],
  right: readonly boolean[],
  face: readonly Point[],
  t: number,
  labels: { right: string; left: string; face: string },
): void {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const at = (point: Point) => [(1 - point.x) * width, point.y * height] as const;
  const unit = width / 640;
  ctx.font = `600 ${Math.round(11 * unit)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textBaseline = "bottom";

  if (face.length > 0) {
    // La malla: cada punto titila apenas, y los más cercanos a la cámara brillan más.
    for (let i = 0; i < face.length; i += FACE_STEP) {
      const point = face[i] as Point;
      const [x, y] = at(point);
      const depth = Math.min(1, Math.max(0, 0.5 - (point.z ?? 0) * 6));
      const pulse = 0.75 + 0.25 * Math.sin(t / 220 + i);
      ctx.globalAlpha = (0.35 + depth * 0.65) * pulse;
      ctx.fillStyle = IR_STRONG;
      ctx.fillRect(x - unit, y - unit, 2 * unit, 2 * unit);
    }
    ctx.globalAlpha = 1;
    brackets(ctx, bounds(face.map(at), 0.12), IR, unit, labels.face);
  }

  hands.forEach((hand, index) => {
    const points = hand.map(at);
    ctx.lineWidth = 2.5 * unit;
    ctx.strokeStyle = IR;
    ctx.shadowColor = IR;
    ctx.shadowBlur = 10 * unit;
    ctx.beginPath();
    for (const [from, to] of HAND_CONNECTIONS) {
      const a = points[from];
      const b = points[to];
      if (!a || !b) continue;
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    points.forEach(([x, y], i) => {
      const tip = i > 0 && i % 4 === 0;
      ctx.beginPath();
      ctx.arc(x, y, (tip ? 4.5 : 3) * unit, 0, Math.PI * 2);
      ctx.fillStyle = tip ? HOT : IR_STRONG;
      ctx.fill();
    });
    brackets(ctx, bounds(points, 0.18), HOT, unit, right[index] ? labels.right : labels.left);
  });
}

type Rect = { x: number; y: number; w: number; h: number };

function bounds(points: readonly (readonly [number, number])[], pad: number): Rect {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  return { x: minX - w * pad, y: minY - h * pad, w: w * (1 + 2 * pad), h: h * (1 + 2 * pad) };
}

/** Las cuatro esquinas de un recuadro de seguimiento, con su cartel arriba. */
function brackets(
  ctx: CanvasRenderingContext2D,
  { x, y, w, h }: Rect,
  color: string,
  unit: number,
  label: string,
): void {
  const arm = Math.min(w, h) * 0.2;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2 * unit;
  ctx.beginPath();
  for (const [cx, cy, dx, dy] of [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ] as const) {
    ctx.moveTo(cx + dx * arm, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * arm);
  }
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(label, x, y - 4 * unit);
}
