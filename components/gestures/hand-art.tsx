"use client";

import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

import { FIST_HOLD_MS, type CalibrationStep } from "@/lib/gestures";
import { cn } from "@/lib/utils/cn";

/**
 * Manos dibujadas en SVG para el tutorial y la ayuda de los gestos. Cada mano es un glifo
 * de trazos redondeados (palma, dedos y pulgar como líneas gruesas): una capa de contorno
 * teal y encima la misma forma más fina en oscuro, así queda la silueta unida con las
 * separaciones de los dedos marcadas. Mano derecha con la palma hacia la cámara, como se
 * ve en el espejo del panel.
 */

export type HandShape = "open" | "point" | "pinch" | "pinch-ready" | "fist";

type Pt = readonly [number, number];

interface Digit {
  points: readonly Pt[];
  width: number;
  /** Doblado sobre la palma: se dibuja con su arruga del nudillo. */
  curled?: boolean;
}

const OUTLINE = 4.5;
const SKIN = "#0c1f21";

// Bases de los dedos (nudillos) y puntas, estirados o doblados.
const BASE = { index: [43, 78], middle: [57, 75], ring: [71, 77], pinky: [84, 84] } as const;
const TIP = { index: [39, 26], middle: [57, 15], ring: [75, 24], pinky: [93, 44] } as const;
const CURLED = { index: [43, 63], middle: [57, 59], ring: [71, 62], pinky: [84, 70] } as const;
const WIDTH = { index: 13, middle: 13.5, ring: 13, pinky: 11 } as const;
type Finger = keyof typeof BASE;
const FINGERS: readonly Finger[] = ["index", "middle", "ring", "pinky"];

const THUMB = {
  open: [
    [44, 116],
    [27, 98],
    [15, 79],
  ],
  tucked: [
    [41, 114],
    [53, 101],
    [70, 98],
  ],
  pinch: [
    [44, 116],
    [27, 95],
    [22, 66],
  ],
  apart: [
    [44, 116],
    [26, 99],
    [12, 86],
  ],
} as const satisfies Record<string, readonly Pt[]>;

const HOOKED_INDEX: readonly Pt[] = [
  [43, 78],
  [33, 55],
  [23, 61],
];

function finger(name: Finger, curled: boolean): Digit {
  // Doblados se ven más gruesos (el dedo plegado de frente).
  const width = WIDTH[name] + (curled ? 2.5 : 0);
  return { points: [BASE[name], curled ? CURLED[name] : TIP[name]], width, curled };
}

function parts(shape: HandShape): { digits: Digit[]; thumb: Digit; thumbOnTop: boolean } {
  switch (shape) {
    case "open":
      return {
        digits: FINGERS.map((name) => finger(name, false)),
        thumb: { points: THUMB.open, width: 14 },
        thumbOnTop: false,
      };
    case "point":
      return {
        digits: FINGERS.map((name) => finger(name, name !== "index")),
        thumb: { points: THUMB.tucked, width: 13 },
        thumbOnTop: true,
      };
    case "fist":
      return {
        digits: FINGERS.map((name) => finger(name, true)),
        thumb: { points: THUMB.tucked, width: 13.5 },
        thumbOnTop: true,
      };
    case "pinch":
    case "pinch-ready":
      return {
        digits: [
          { points: HOOKED_INDEX, width: WIDTH.index },
          ...FINGERS.slice(1).map((name) => finger(name, false)),
        ],
        thumb: { points: shape === "pinch" ? THUMB.pinch : THUMB.apart, width: 14 },
        thumbOnTop: false,
      };
  }
}

const path = (points: readonly Pt[]) =>
  points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");

function Strokes({ digits, extra = 0, color }: { digits: Digit[]; extra?: number; color: string }) {
  return digits.map((digit, i) => (
    <path
      key={i}
      d={path(digit.points)}
      stroke={color}
      strokeWidth={digit.width + extra}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ));
}

function Palm({ grow = 0, color }: { grow?: number; color: string }) {
  return (
    <>
      <rect
        x={34 - grow / 2}
        y={70 - grow / 2}
        width={58 + grow}
        height={58 + grow}
        rx={24 + grow / 2}
        fill={color}
      />
      <path
        d="M63 124 L63 146"
        stroke={color}
        strokeWidth={34 + grow}
        strokeLinecap="round"
        fill="none"
      />
    </>
  );
}

export interface HandGlyphProps {
  shape: HandShape;
  className?: string;
  /** Dibujarla como mano izquierda (espejada). */
  mirrored?: boolean;
  /** Teal de marca; `muted` la apaga (ayuda en reposo). */
  tone?: "brand" | "muted";
  title?: string;
}

/** Una mano en SVG (escala con el contenedor: definí el alto con `className`). */
export function HandGlyph({ shape, className, mirrored, tone = "brand", title }: HandGlyphProps) {
  const { digits, thumb, thumbOnTop } = parts(shape);
  const line = tone === "brand" ? "var(--color-brand-teal)" : "rgb(255 255 255 / 0.55)";
  const under = thumbOnTop ? digits : [...digits, thumb];
  const crease = "rgb(0 221 179 / 0.4)";
  return (
    <svg
      viewBox="0 0 120 160"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={cn("h-full w-auto overflow-visible", mirrored && "-scale-x-100", className)}
    >
      {/* Contorno: la silueta completa, un poco más gruesa. */}
      <Palm grow={OUTLINE} color={line} />
      <Strokes digits={under} extra={OUTLINE} color={line} />
      {/* Relleno encima: tapa las uniones y deja las separaciones de los dedos. */}
      <Palm color={SKIN} />
      <Strokes digits={under} color={SKIN} />
      {/* Arrugas: la palma y los nudillos de los dedos doblados. */}
      <path
        d="M45 104 Q60 95 80 100"
        stroke={crease}
        strokeWidth={1.6}
        strokeLinecap="round"
        fill="none"
      />
      {digits
        .filter((digit) => digit.curled)
        .map((digit, i) => {
          const [x, y] = digit.points[1] ?? [0, 0];
          return (
            <path
              key={i}
              d={`M${x - 4} ${y + 7} Q${x} ${y + 9} ${x + 4} ${y + 7}`}
              stroke={crease}
              strokeWidth={1.4}
              strokeLinecap="round"
              fill="none"
            />
          );
        })}
      {thumbOnTop && (
        <>
          <Strokes digits={[thumb]} extra={OUTLINE} color={line} />
          <Strokes digits={[thumb]} color={SKIN} />
        </>
      )}
      {shape === "pinch" && (
        <circle
          cx={22.5}
          cy={63}
          r={4}
          fill="var(--color-brand-teal)"
          className="drop-shadow-[0_0_6px_rgb(0_221_179)]"
        />
      )}
    </svg>
  );
}

/** Recorrido de la mano en cada paso: aparece, se desliza y se desvanece (4 claves, igual que `times`). */
const SWIPE: Record<"right" | "left" | "up" | "down", { x?: number[]; y?: number[] }> = {
  right: { x: [-56, -56, 56, 56] },
  left: { x: [56, 56, -56, -56] },
  up: { y: [34, 34, -34, -34] },
  down: { y: [-34, -34, 34, 34] },
};

/** Flecha punteada que avanza en la dirección del gesto. */
function Trail({ direction }: { direction: "right" | "left" | "up" | "down" }) {
  const rotation = { right: 0, down: 90, left: 180, up: 270 }[direction];
  return (
    <svg
      aria-hidden
      viewBox="-100 -20 200 40"
      className="absolute top-1/2 left-1/2 w-[78%] overflow-visible"
      style={{ transform: `translate(-50%, -50%) rotate(${rotation}deg)` }}
    >
      <motion.path
        d="M-80 0 L72 0"
        stroke="var(--color-brand-teal)"
        strokeOpacity={0.45}
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray="2 10"
        fill="none"
        animate={{ strokeDashoffset: [0, -24] }}
        transition={{ repeat: Infinity, duration: 0.6, ease: "linear" }}
      />
      <path
        d="M64 -10 L80 0 L64 10"
        stroke="var(--color-brand-teal)"
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

/** Anillo de avance (pasos que se sostienen). */
function Ring({ progress, className }: { progress: number; className?: string }) {
  const r = 46;
  const length = 2 * Math.PI * r;
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={cn("-rotate-90", className)}>
      <circle cx={50} cy={50} r={r} stroke="rgb(255 255 255 / 0.12)" strokeWidth={4} fill="none" />
      <circle
        cx={50}
        cy={50}
        r={r}
        stroke="var(--color-brand-teal)"
        strokeWidth={4}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={length}
        strokeDashoffset={length * (1 - Math.min(1, Math.max(0, progress)))}
        className="transition-[stroke-dashoffset] duration-100"
      />
    </svg>
  );
}

export { Ring as HoldRing };

export interface StepArtProps {
  step: CalibrationStep | "done";
  /** Avance real del paso (mano y puño sostenidos). */
  progress: number;
  /** El paso que se acaba de completar: muestra la tilde. */
  celebrating: CalibrationStep | null;
  reduce: boolean;
}

/** La ilustración animada de cada paso del tutorial. */
export function StepArt({ step, progress, celebrating, reduce }: StepArtProps) {
  const loop = (duration: number) =>
    reduce ? { duration: 0 } : { repeat: Infinity, duration, ease: "easeInOut" as const };
  let art: ReactNode;
  switch (step) {
    case "hand":
      art = (
        <div className="relative grid h-full place-items-center">
          <Ring progress={progress} className="absolute h-[88%]" />
          <motion.div
            className="h-[70%]"
            style={{ transformOrigin: "50% 90%" }}
            animate={reduce ? undefined : { rotate: [-9, 9, -9] }}
            transition={loop(1.8)}
          >
            <HandGlyph shape="open" />
          </motion.div>
        </div>
      );
      break;
    case "right":
    case "left":
    case "up":
    case "down":
      art = (
        <div className="relative grid h-full place-items-center">
          <Trail direction={step} />
          <motion.div
            className="h-[70%]"
            animate={reduce ? undefined : { ...SWIPE[step], opacity: [0, 1, 1, 0] }}
            transition={
              reduce
                ? undefined
                : {
                    repeat: Infinity,
                    duration: 1.5,
                    ease: [0.4, 0, 0.2, 1],
                    times: [0, 0.2, 0.8, 1],
                  }
            }
          >
            <HandGlyph shape={step === "up" || step === "down" ? "point" : "open"} />
          </motion.div>
        </div>
      );
      break;
    case "pinch":
      art = (
        <div className="relative grid h-full place-items-center">
          <div className="relative aspect-[3/4] h-[72%]">
            <motion.div
              className="absolute inset-0 flex justify-center"
              animate={reduce ? undefined : { opacity: [1, 1, 0, 0, 1] }}
              transition={
                reduce
                  ? undefined
                  : { repeat: Infinity, duration: 1.6, times: [0, 0.35, 0.45, 0.9, 1] }
              }
            >
              <HandGlyph shape="pinch-ready" />
            </motion.div>
            <motion.div
              className="absolute inset-0 flex justify-center"
              initial={{ opacity: reduce ? 1 : 0 }}
              animate={reduce ? undefined : { opacity: [0, 0, 1, 1, 0] }}
              transition={
                reduce
                  ? undefined
                  : { repeat: Infinity, duration: 1.6, times: [0, 0.35, 0.45, 0.9, 1] }
              }
            >
              <HandGlyph shape="pinch" />
            </motion.div>
          </div>
        </div>
      );
      break;
    case "fist":
      art = (
        <div className="relative grid h-full place-items-center">
          <Ring progress={progress} className="absolute h-[88%]" />
          <motion.div
            className="h-[64%]"
            animate={reduce || progress > 0 ? undefined : { scale: [1, 0.94, 1] }}
            transition={loop(1.2)}
          >
            <HandGlyph shape="fist" />
          </motion.div>
          <span className="absolute bottom-2 rounded-full bg-black/50 px-2.5 py-0.5 text-caption font-semibold text-brand-teal tabular-nums">
            {progress > 0
              ? `${((1 - Math.min(1, progress)) * (FIST_HOLD_MS / 1000)).toFixed(1).replace(".", ",")} s`
              : "1 s quieto"}
          </span>
        </div>
      );
      break;
    case "sections":
      art = (
        <div className="relative grid h-full place-items-center">
          <Trail direction="right" />
          <motion.div
            className="flex h-[62%] items-end gap-3"
            animate={reduce ? undefined : { x: [-44, -44, 44, 44], opacity: [0, 1, 1, 0] }}
            transition={
              reduce
                ? undefined
                : {
                    repeat: Infinity,
                    duration: 1.7,
                    ease: [0.4, 0, 0.2, 1],
                    times: [0, 0.2, 0.8, 1],
                  }
            }
          >
            <HandGlyph shape="open" mirrored />
            <HandGlyph shape="open" />
          </motion.div>
        </div>
      );
      break;
    case "done":
      art = (
        <div className="grid h-full place-items-center">
          <motion.span
            initial={reduce ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 18 }}
            className="grid size-24 place-items-center rounded-full bg-brand-teal text-black shadow-[0_0_48px_rgb(0_221_179/0.55)]"
          >
            <Check aria-hidden className="size-12" strokeWidth={3} />
          </motion.span>
        </div>
      );
      break;
  }

  return (
    <div className="relative h-full overflow-hidden">
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(60%_70%_at_50%_55%,rgb(0_221_179/0.16),transparent_70%)]"
      />
      {art}
      <AnimatePresence>
        {celebrating && (
          <motion.div
            key={celebrating}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 grid place-items-center bg-black/55 backdrop-blur-[2px]"
          >
            <motion.span
              initial={reduce ? false : { scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 16 }}
              className="flex flex-col items-center gap-2"
            >
              <span className="grid size-16 place-items-center rounded-full bg-brand-teal text-black shadow-[0_0_40px_rgb(0_221_179/0.6)]">
                <Check aria-hidden className="size-9" strokeWidth={3} />
              </span>
              <span className="font-display text-lead font-semibold text-text-primary">¡Bien!</span>
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
