import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * La mano de costado, para enseñar a inclinarla: palma hacia la pantalla (a la derecha),
 * cuatro dedos en capas (el meñique atrás, el índice adelante) y el pulgar. Gira sobre la
 * muñeca: hacia la derecha (las puntas hacia la pantalla) baja; hacia la izquierda, sube.
 * Las animaciones son SVG nativas (SMIL): giran exactamente sobre la muñeca, también en los
 * navegadores de TV.
 */

const TEAL = "var(--color-brand-teal)";
const MUTED = "rgb(255 255 255 / 0.62)";
const SKIN = "#0c1f21";
const OUTLINE = 4.5;
/** Muñeca: el punto sobre el que gira la mano (coordenadas del dibujo). */
const WRIST = "50 140";
/** Inclinación de la demostración (grados). */
export const DEMO_TILT = 22;

const FINGERS = [
  [38, 40, 12],
  [43, 27, 13],
  [48, 20, 13.5],
  [53, 27, 13],
] as const;

function Palm({ grow, color }: { grow: number; color: string }) {
  return (
    <rect
      x={35 - grow / 2}
      y={78 - grow / 2}
      width={30 + grow}
      height={66 + grow}
      rx={13 + grow / 2}
      fill={color}
    />
  );
}

function Finger({
  at,
  grow,
  color,
}: {
  at: (typeof FINGERS)[number];
  grow: number;
  color: string;
}) {
  const [x, tip, width] = at;
  return (
    <path
      d={`M${x} 86 L${x + 1} ${tip}`}
      stroke={color}
      strokeWidth={width + grow}
      strokeLinecap="round"
      fill="none"
    />
  );
}

function Thumb({ grow, color }: { grow: number; color: string }) {
  return (
    <path
      d="M60 128 L72 106 L76 90"
      stroke={color}
      strokeWidth={12 + grow}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
}

/** La mano de costado (sin el antebrazo), lista para girar sobre la muñeca. */
function SideHandShape({ tone }: { tone: "brand" | "muted" }) {
  const line = tone === "brand" ? TEAL : MUTED;
  const crease = tone === "brand" ? "rgb(0 221 179 / 0.35)" : "rgb(255 255 255 / 0.28)";
  return (
    <>
      <Palm grow={OUTLINE} color={line} />
      <Palm grow={0} color={SKIN} />
      {FINGERS.map((at) => (
        <g key={at[0]}>
          <Finger at={at} grow={OUTLINE} color={line} />
          <Finger at={at} grow={0} color={SKIN} />
        </g>
      ))}
      <path
        d="M41 112 Q50 106 60 110"
        stroke={crease}
        strokeWidth={1.6}
        strokeLinecap="round"
        fill="none"
      />
      <Thumb grow={OUTLINE} color={line} />
      <Thumb grow={0} color={SKIN} />
    </>
  );
}

function Forearm({ tone }: { tone: "brand" | "muted" }) {
  const line = tone === "brand" ? TEAL : MUTED;
  return (
    <>
      <path d="M50 142 L44 210" stroke={line} strokeWidth={32 + OUTLINE} strokeLinecap="round" />
      <path d="M50 142 L44 210" stroke={SKIN} strokeWidth={32} strokeLinecap="round" />
    </>
  );
}

/** Mano de costado quieta, inclinada `angle` grados (positivo: las puntas hacia la pantalla). */
export function SideHand({
  angle = 0,
  tone = "brand",
  className,
  style,
}: {
  angle?: number;
  tone?: "brand" | "muted";
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 220"
      className={cn("h-full w-auto overflow-visible", className)}
      style={style}
    >
      <Forearm tone={tone} />
      <g transform={`rotate(${angle} ${WRIST})`}>
        <SideHandShape tone={tone} />
      </g>
    </svg>
  );
}

type TiltKind = "down" | "up" | "both";

/** Cuadros clave de cada demostración: ángulo de la mano y fila marcada en la pantalla. */
const KEYS: Record<TiltKind, { angles: number[]; rows: number[]; times: number[]; dur: number }> = {
  down: { angles: [0, 1, 1, 0], rows: [1, 2, 2, 1], times: [0, 0.3, 0.78, 1], dur: 2.4 },
  up: { angles: [0, -1, -1, 0], rows: [1, 0, 0, 1], times: [0, 0.3, 0.78, 1], dur: 2.4 },
  both: {
    angles: [0, 1, 1, 0, 0, -1, -1, 0, 0],
    rows: [1, 2, 2, 1, 1, 0, 0, 1, 1],
    times: [0, 0.14, 0.38, 0.48, 0.52, 0.64, 0.88, 0.97, 1],
    dur: 4.8,
  },
};

const ROW_Y = (row: number) => 56 + row * 30;
const join = (values: readonly (number | string)[]) => values.join(";");

/** La pantalla de la demostración: una grilla de tarjetas con una marcada y la cámara arriba. */
function Screen({ kind, reduce, row }: { kind: TiltKind; reduce: boolean; row?: number }) {
  const { rows, times, dur } = KEYS[kind];
  const still = row ?? (kind === "up" ? 0 : 2);
  return (
    <g>
      <rect
        x={150}
        y={40}
        width={122}
        height={108}
        rx={10}
        fill="#071214"
        stroke="rgb(255 255 255 / 0.25)"
        strokeWidth={2}
      />
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((column) => (
          <rect
            key={`${row}-${column}`}
            x={162 + column * 36}
            y={ROW_Y(row)}
            width={30}
            height={22}
            rx={4}
            fill="rgb(255 255 255 / 0.08)"
          />
        )),
      )}
      <rect
        x={198}
        y={ROW_Y(reduce ? still : 1)}
        width={30}
        height={22}
        rx={4}
        fill="rgb(0 221 179 / 0.25)"
        stroke={TEAL}
        strokeWidth={2.5}
      >
        {!reduce && (
          <animate
            attributeName="y"
            values={join(rows.map(ROW_Y))}
            keyTimes={join(times)}
            dur={`${dur}s`}
            repeatCount="indefinite"
            calcMode="spline"
            keySplines={join(times.slice(1).map(() => "0.45 0 0.2 1"))}
          />
        )}
      </rect>
      {/* La cámara arriba de la pantalla y el pie. */}
      <rect
        x={201}
        y={28}
        width={20}
        height={8}
        rx={4}
        fill="none"
        stroke="#9bb3ae"
        strokeWidth={1.5}
      />
      <circle cx={211} cy={32} r={3} fill="#9bb3ae" />
      <path
        d="M200 148 L194 164 M222 148 L228 164 M186 164 L236 164"
        stroke="rgb(255 255 255 / 0.25)"
        strokeWidth={2}
      />
    </g>
  );
}

function Arrow({ direction, children }: { direction: "down" | "up"; children?: ReactNode }) {
  const d =
    direction === "down"
      ? "M286 70 L286 116 M277 107 L286 117 L295 107"
      : "M286 116 L286 70 M277 79 L286 69 L295 79";
  return (
    <path
      d={d}
      stroke={TEAL}
      strokeWidth={4}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </path>
  );
}

/** Lo que la persona está haciendo (pasos del tutorial): su inclinación en vivo. */
export interface TiltLive {
  /** Grados desde la posición del medio (positivo: puntas abajo). */
  delta: number;
  /** Grados que alcanzan para el paso. */
  reach: number;
}

/**
 * La demostración de inclinar la mano: la mano de costado baja (o sube) las puntas y la
 * marca de la pantalla baja (o sube) con ella. `both` alterna las dos (la guía del final).
 * Con `live` (la cámara ve una mano), la mano dibujada deja de actuar y copia la de quien
 * usa la app ("Vos"), con la posición a la que hay que llegar punteada; al llegar se pinta.
 * Se ubica en el centro del contenedor con el alto de `--hand`, como las otras.
 */
export function TiltDemo({
  kind,
  reduce,
  live,
}: {
  kind: TiltKind;
  reduce: boolean;
  live?: TiltLive | null;
}) {
  const { angles, times, dur } = KEYS[kind];
  const sign = kind === "up" ? -1 : 1;
  const animate = !reduce && !live;
  const reached = live ? live.delta * sign >= live.reach : false;
  const angle = live ? Math.max(-40, Math.min(40, live.delta)) : reduce ? sign * DEMO_TILT : 0;
  const opacity = (direction: "down" | "up") =>
    join(angles.map((value) => ((direction === "down" ? value > 0 : value < 0) ? 1 : 0.15)));
  return (
    <div
      className="absolute"
      style={{ left: "50%", top: "50%", height: "calc(var(--hand) * 1.15)" }}
    >
      <svg
        aria-hidden
        viewBox="-20 0 320 230"
        className="h-full w-auto overflow-visible"
        style={{ transform: "translate(-50%, -50%)" }}
      >
        {/* La posición del medio y, con la mano en vivo, hasta dónde inclinarla. */}
        <g opacity={0.22}>
          <Outline angle={0} />
        </g>
        {live && (
          <g opacity={reached ? 0.7 : 0.45}>
            <Outline angle={sign * DEMO_TILT} color={TEAL} />
          </g>
        )}
        <Forearm tone={live && !reached ? "muted" : "brand"} />
        <g
          transform={`rotate(${angle} ${WRIST})`}
          style={live ? { transition: "transform 90ms linear" } : undefined}
        >
          {animate && (
            <animateTransform
              attributeName="transform"
              type="rotate"
              values={join(angles.map((value) => `${value * DEMO_TILT} ${WRIST}`))}
              keyTimes={join(times)}
              dur={`${dur}s`}
              repeatCount="indefinite"
              calcMode="spline"
              keySplines={join(times.slice(1).map(() => "0.45 0 0.2 1"))}
            />
          )}
          <SideHandShape tone={live && !reached ? "muted" : "brand"} />
        </g>
        {live && (
          <g>
            <rect x={-4} y={196} width={46} height={20} rx={10} fill="rgb(255 255 255 / 0.1)" />
            <text
              x={19}
              y={210}
              textAnchor="middle"
              fill="rgb(255 255 255 / 0.8)"
              fontSize={11}
              fontWeight={700}
              letterSpacing={1}
            >
              VOS
            </text>
          </g>
        )}
        <Screen
          kind={kind}
          reduce={!animate}
          row={live ? (reached ? (sign > 0 ? 2 : 0) : 1) : undefined}
        />
        {(kind === "down" || kind === "both") && (
          <Arrow direction="down">
            {kind === "both" && animate && (
              <animate
                attributeName="opacity"
                values={opacity("down")}
                keyTimes={join(times)}
                dur={`${dur}s`}
                repeatCount="indefinite"
              />
            )}
          </Arrow>
        )}
        {(kind === "up" || (kind === "both" && animate)) && (
          <Arrow direction="up">
            {kind === "both" && (
              <animate
                attributeName="opacity"
                values={opacity("up")}
                keyTimes={join(times)}
                dur={`${dur}s`}
                repeatCount="indefinite"
              />
            )}
          </Arrow>
        )}
      </svg>
    </div>
  );
}

/** Contorno punteado de la mano de costado, inclinada `angle` grados. */
function Outline({ angle, color = "#fff" }: { angle: number; color?: string }) {
  return (
    <g transform={`rotate(${angle} ${WRIST})`}>
      <rect
        x={35}
        y={78}
        width={30}
        height={66}
        rx={13}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeDasharray="4 5"
      />
      <rect
        x={40}
        y={13}
        width={20}
        height={78}
        rx={10}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeDasharray="4 5"
      />
    </g>
  );
}
