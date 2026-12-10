"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { FIST_HOLD_MS, type CalibrationStep, type Pose } from "@/lib/gestures";
import { pick } from "@/lib/i18n/copy";
import { formatNumber } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";

import { TiltDemo } from "./hand-side";

/**
 * Manos dibujadas en SVG para el tutorial, la guía y el panel de los gestos. Cada mano es un
 * glifo de trazos redondeados (palma, dedos y pulgar como líneas gruesas): una capa de
 * contorno teal y encima la misma forma más fina en oscuro, así queda la silueta unida con
 * las separaciones de los dedos marcadas. Mano derecha con la palma hacia la cámara, como se
 * ve en un espejo. Nunca se muestra la imagen de una persona: todo es dibujo.
 *
 * Las transformaciones van en `transform` (no en las propiedades sueltas `scale`, `rotate` o
 * `translate`, que los navegadores de TV con Chromium 94 no conocen).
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

/** Punto donde se tocan pulgar e índice en la pinza (coordenadas del viewBox 120 × 160). */
const PINCH_POINT: Pt = [22.5, 63];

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

/** La forma que se dibuja para cada pose reconocida. */
export function poseShape(pose: Pose): HandShape {
  return pose === "none" ? "open" : pose;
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
  /** Teal de marca; `muted` la apaga (la mano de quien usa la app, ayudas en reposo). */
  tone?: "brand" | "muted";
  title?: string;
}

/** Una mano en SVG (escala con el contenedor: definí el alto con `className`). */
export function HandGlyph({ shape, className, mirrored, tone = "brand", title }: HandGlyphProps) {
  const { digits, thumb, thumbOnTop } = parts(shape);
  const line = tone === "brand" ? "var(--color-brand-teal)" : "rgb(255 255 255 / 0.62)";
  const under = thumbOnTop ? digits : [...digits, thumb];
  const crease = tone === "brand" ? "rgb(0 221 179 / 0.4)" : "rgb(255 255 255 / 0.28)";
  return (
    <svg
      viewBox="0 0 120 160"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={cn("h-full w-auto overflow-visible", className)}
      style={mirrored ? { transform: "scaleX(-1)" } : undefined}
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
          cx={PINCH_POINT[0]}
          cy={PINCH_POINT[1]}
          r={4}
          fill={line}
          className={tone === "brand" ? "drop-shadow-[0_0_6px_rgb(0_221_179)]" : undefined}
        />
      )}
    </svg>
  );
}

const RING_RADIUS = 46;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/**
 * Anillo de avance de los gestos que se sostienen. Con `progress` muestra el avance real;
 * con `loop` se llena solo, en el tiempo del gesto (guía y demostraciones).
 */
function Ring({
  progress = 0,
  loop,
  reduce,
  className,
}: {
  progress?: number;
  loop?: boolean;
  reduce?: boolean;
  className?: string;
}) {
  const offset = RING_LENGTH * (1 - Math.min(1, Math.max(0, progress)));
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      className={className}
      style={{ transform: "rotate(-90deg)" }}
    >
      <circle
        cx={50}
        cy={50}
        r={RING_RADIUS}
        stroke="rgb(255 255 255 / 0.12)"
        strokeWidth={4}
        fill="none"
      />
      <motion.circle
        cx={50}
        cy={50}
        r={RING_RADIUS}
        stroke="var(--color-brand-teal)"
        strokeWidth={4}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={RING_LENGTH}
        initial={false}
        animate={
          loop && !reduce
            ? { strokeDashoffset: [RING_LENGTH, RING_LENGTH, 0, 0] }
            : { strokeDashoffset: loop ? RING_LENGTH * 0.25 : offset }
        }
        transition={
          loop && !reduce
            ? {
                repeat: Infinity,
                duration: FIST_HOLD_MS / 1000 + 0.9,
                times: [0, 0.2, 0.82, 1],
                ease: "linear",
              }
            : { duration: 0.1 }
        }
        className="drop-shadow-[0_0_6px_rgb(0_221_179/0.8)]"
      />
    </svg>
  );
}

export { Ring as HoldRing };

/* ── Demostraciones ──────────────────────────────────────────────────────────────────────
 * Funcionan en cualquier tamaño: todo se ubica en porcentajes del contenedor (que tiene que
 * ser `relative`, con alto definido y `overflow-hidden`) y la mano mide `--hand` de alto
 * (p. ej. `min(34vh, 52vw)` a pantalla completa o `60%` en una tarjeta). `--arrow` es el
 * tamaño de la flecha del recorrido.
 */

type Side = "right" | "left";

/** Recorrido de punta a punta (4 claves, como `TIMES`): aparece, cruza y se desvanece. */
const PATH: Record<Side, { left: string[] }> = {
  right: { left: ["18%", "18%", "82%", "82%"] },
  left: { left: ["82%", "82%", "18%", "18%"] },
};
const TIMES = [0, 0.16, 0.8, 1];
const SWIPE_SECONDS = 1.9;
/** Estela: copias que siguen a la mano con un poco de retraso y más transparentes. */
const ECHOES = [
  { lag: 0.12, opacity: 0.12 },
  { lag: 0.06, opacity: 0.28 },
  { lag: 0, opacity: 1 },
] as const;

const ARROW = { right: ChevronRight, left: ChevronLeft };
const ARROW_AT: Record<Side, CSSProperties> = {
  right: { left: "92%", top: "50%" },
  left: { left: "8%", top: "50%" },
};

const DOTS = "radial-gradient(circle, rgb(0 221 179 / 0.55) 0 2px, transparent 2.6px)";

/** Línea punteada de punta a punta, que avanza en la dirección del gesto, y su flecha. */
function Trail({ direction, reduce }: { direction: Side; reduce: boolean }) {
  const forward = direction === "right";
  const Arrow = ARROW[direction];
  const line: CSSProperties = {
    left: "8%",
    right: "8%",
    top: "50%",
    height: 6,
    marginTop: -3,
    backgroundSize: "16px 6px",
  };
  const step = ["0px 0px", "16px 0px"];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <motion.div
        className="absolute"
        style={{ ...line, backgroundImage: DOTS }}
        animate={reduce ? undefined : { backgroundPosition: forward ? step : [...step].reverse() }}
        transition={{ repeat: Infinity, duration: 0.55, ease: "linear" }}
      />
      <div
        className="absolute"
        style={{ ...ARROW_AT[direction], transform: "translate(-50%, -50%)" }}
      >
        <Arrow
          className="text-brand-teal drop-shadow-[0_0_12px_rgb(0_221_179/0.8)]"
          style={{ width: "var(--arrow, 3rem)", height: "var(--arrow, 3rem)" }}
          strokeWidth={2.5}
        />
      </div>
    </div>
  );
}

/** Ubica algo en el centro del contenedor con el alto de la mano (`scale` lo agranda). */
function Placed({ children, scale = 1 }: { children: ReactNode; scale?: number }) {
  return (
    <div
      className="absolute"
      style={{ left: "50%", top: "50%", height: `calc(var(--hand) * ${scale})` }}
    >
      <div className="h-full" style={{ transform: "translate(-50%, -50%)" }}>
        {children}
      </div>
    </div>
  );
}

/** La mano (o las dos) cruzando el escenario con su estela. */
function Traverse({
  direction,
  shape,
  two,
  reduce,
}: {
  direction: Side;
  shape: HandShape;
  two?: boolean;
  reduce: boolean;
}) {
  const echoes = reduce ? ECHOES.slice(-1) : ECHOES;
  return (
    <>
      <Trail direction={direction} reduce={reduce} />
      {echoes.map(({ lag, opacity }) => (
        <motion.div
          key={lag}
          className="absolute"
          style={{
            left: "50%",
            top: "50%",
            height: two ? "calc(var(--hand) * 0.8)" : "var(--hand)",
          }}
          initial={reduce ? false : { opacity: 0 }}
          animate={reduce ? undefined : { ...PATH[direction], opacity: [0, opacity, opacity, 0] }}
          transition={
            reduce
              ? undefined
              : {
                  repeat: Infinity,
                  duration: SWIPE_SECONDS,
                  ease: [0.45, 0, 0.2, 1],
                  times: TIMES,
                  delay: lag,
                }
          }
        >
          <div className="flex h-full gap-[0.6em]" style={{ transform: "translate(-50%, -50%)" }}>
            {two && <HandGlyph shape="open" mirrored />}
            <HandGlyph shape={shape} />
          </div>
        </motion.div>
      ))}
    </>
  );
}

/** Anillo alrededor de la mano (pasos que se sostienen). */
function RingAround({ progress, reduce }: { progress: number | undefined; reduce: boolean }) {
  return (
    <div
      className="absolute"
      style={{ left: "50%", top: "50%", height: "calc(var(--hand) * 1.32)", aspectRatio: "1" }}
    >
      <div className="size-full" style={{ transform: "translate(-50%, -50%)" }}>
        <Ring
          progress={progress}
          loop={progress === undefined}
          reduce={reduce}
          className="size-full"
        />
      </div>
    </div>
  );
}

const loop = (reduce: boolean, duration: number) =>
  reduce ? { duration: 0 } : { repeat: Infinity, duration, ease: "easeInOut" as const };

/** Cada paso del tutorial, más `tilt` (bajar y subir, alternados: la guía del final). */
export type DemoKind = CalibrationStep | "tilt";

export interface GestureDemoProps {
  kind: DemoKind;
  reduce: boolean;
  /**
   * Avance real de los gestos que se sostienen (mano y puño). Sin él, el anillo se llena
   * solo, como demostración.
   */
  progress?: number;
}

/** La demostración animada de un gesto, dibujada solo con manos en SVG. */
export function GestureDemo({ kind, reduce, progress }: GestureDemoProps) {
  switch (kind) {
    case "hand":
      return (
        <>
          <RingAround progress={progress} reduce={reduce} />
          <Placed>
            <motion.div
              className="h-full"
              style={{ transformOrigin: "50% 90%" }}
              animate={reduce ? undefined : { rotate: [-9, 9, -9] }}
              transition={loop(reduce, 1.8)}
            >
              <HandGlyph shape="open" />
            </motion.div>
          </Placed>
        </>
      );
    case "right":
    case "left":
      return <Traverse direction={kind} shape="open" reduce={reduce} />;
    case "tilt-down":
      return <TiltDemo kind="down" reduce={reduce} />;
    case "tilt-up":
      return <TiltDemo kind="up" reduce={reduce} />;
    case "tilt":
      return <TiltDemo kind="both" reduce={reduce} />;
    case "sections":
      return <Traverse direction="right" shape="open" two reduce={reduce} />;
    case "pinch": {
      // Se abre, se cierra (con una onda en la punta de los dedos) y vuelve a abrirse.
      const timing = (times: number[]) =>
        reduce ? undefined : { repeat: Infinity, duration: 1.8, times };
      return (
        <Placed>
          <div className="relative h-full" style={{ aspectRatio: "3 / 4" }}>
            <motion.div
              className="absolute inset-0 flex justify-center"
              animate={reduce ? { opacity: 0 } : { opacity: [1, 1, 0, 0, 1] }}
              transition={timing([0, 0.34, 0.42, 0.88, 1])}
            >
              <HandGlyph shape="pinch-ready" />
            </motion.div>
            <motion.div
              className="absolute inset-0 flex justify-center"
              initial={{ opacity: reduce ? 1 : 0 }}
              animate={reduce ? undefined : { opacity: [0, 0, 1, 1, 0] }}
              transition={timing([0, 0.34, 0.42, 0.88, 1])}
            >
              <HandGlyph shape="pinch" />
            </motion.div>
            {!reduce && (
              <motion.span
                aria-hidden
                className="absolute rounded-full border-2 border-brand-teal"
                style={{
                  left: `${(PINCH_POINT[0] / 120) * 100}%`,
                  top: `${(PINCH_POINT[1] / 160) * 100}%`,
                  width: "30%",
                  aspectRatio: "1",
                  marginLeft: "-15%",
                  marginTop: "-15%",
                }}
                initial={{ opacity: 0 }}
                animate={{ scale: [0.2, 0.2, 1.7, 1.7], opacity: [0, 0.9, 0, 0] }}
                transition={timing([0, 0.42, 0.72, 1])}
              />
            )}
          </div>
        </Placed>
      );
    }
    case "fist":
      return (
        <>
          <RingAround progress={progress} reduce={reduce} />
          <Placed scale={0.92}>
            <motion.div
              className="h-full"
              animate={reduce || (progress ?? 0) > 0 ? undefined : { scale: [1, 0.94, 1] }}
              transition={loop(reduce, 1.2)}
            >
              <HandGlyph shape="fist" />
            </motion.div>
          </Placed>
          <span
            className="absolute bottom-[6%] left-1/2 rounded-full bg-black/60 px-3 py-1 text-caption font-semibold whitespace-nowrap text-brand-teal tabular-nums"
            style={{ transform: "translateX(-50%)" }}
          >
            <HoldLabel progress={progress} />
          </span>
        </>
      );
  }
}

/** La cuenta regresiva del puño (o la consigna, mientras no se cierra). */
function HoldLabel({ progress }: { progress: number | undefined }) {
  const locale = useLocale();
  if (progress === undefined || progress <= 0) {
    return pick(locale, { es: "1 s quieto", en: "Hold 1 s" });
  }
  const seconds = (1 - Math.min(1, progress)) * (FIST_HOLD_MS / 1000);
  return `${formatNumber(locale, seconds, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
}
