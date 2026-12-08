import { useId } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Geometría del wordmark "flow": trazos redondeados de grosor fijo y la "o" como anillo con
 * play. La comparten el logo y la intro animada, así los dos dibujan lo mismo.
 */
export const FLOW_LOGO = {
  viewBox: "0 0 336 140",
  width: 336,
  height: 140,
  stroke: 22,
  /** Trazos de las letras, en orden de escritura. */
  strokes: {
    fStem: "M28 116 V52 C28 32 40 22 60 22 H66",
    fBar: "M13 56 H58",
    l: "M92 22 V116",
    w: "M228 55 L251 116 L274 62 L297 116 L320 55",
  },
  /** La "o": anillo un poco más fino que las letras, para que respire el play. */
  ring: { cx: 160, cy: 85, r: 32, stroke: 20 },
  /** Play dentro de la "o". */
  play: "M155 75 L155 95 L172 85 Z",
} as const;

export const FLOW_TEAL = "#00ddb3";

export interface FlowLogoProps {
  /** `wordmark`: "flow" completo. `mark`: solo el anillo con play (favicon, nav compacta). */
  variant?: "wordmark" | "mark";
  /** `solid`: un solo color (`currentColor` si se pide). `gradient`: teal con volumen. */
  tone?: "solid" | "gradient";
  /** Texto accesible. Vacío: decorativo. */
  title?: string;
  className?: string;
}

/** Logo de Flow dibujado en SVG (escala sin pérdida, hereda el color con `tone="solid"`). */
export function FlowLogo({
  variant = "wordmark",
  tone = "gradient",
  title = "Flow",
  className,
}: FlowLogoProps) {
  const id = useId().replace(/:/g, "");
  const fill = tone === "gradient" ? `url(#${id}-fill)` : "currentColor";
  const ring = tone === "gradient" ? `url(#${id}-ring)` : "currentColor";
  const { ring: circle } = FLOW_LOGO;
  const viewBox =
    variant === "mark"
      ? `${circle.cx - circle.r - 12} ${circle.cy - circle.r - 12} ${2 * (circle.r + 12)} ${2 * (circle.r + 12)}`
      : FLOW_LOGO.viewBox;
  return (
    <svg
      viewBox={viewBox}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title || undefined}
      className={cn("h-auto", tone === "solid" && "text-[#00ddb3]", className)}
    >
      {tone === "gradient" && (
        <defs>
          {/* En coordenadas del dibujo: la barra de la "f" no tiene alto y el gradiente se perdería. */}
          <linearGradient
            id={`${id}-fill`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="10"
            x2="0"
            y2="130"
          >
            <stop offset="0%" stopColor="#3ff5cf" />
            <stop offset="55%" stopColor={FLOW_TEAL} />
            <stop offset="100%" stopColor="#00b894" />
          </linearGradient>
          {/* El anillo gira de claro a oscuro: el volumen del logo original. */}
          <linearGradient
            id={`${id}-ring`}
            gradientUnits="userSpaceOnUse"
            x1="128"
            y1="50"
            x2="195"
            y2="122"
          >
            <stop offset="0%" stopColor="#6dffe6" />
            <stop offset="45%" stopColor={FLOW_TEAL} />
            <stop offset="100%" stopColor="#00594b" />
          </linearGradient>
        </defs>
      )}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={FLOW_LOGO.stroke}>
        {variant === "wordmark" && (
          <>
            <path d={FLOW_LOGO.strokes.fStem} stroke={fill} />
            <path d={FLOW_LOGO.strokes.fBar} stroke={fill} />
            <path d={FLOW_LOGO.strokes.l} stroke={fill} />
            <path d={FLOW_LOGO.strokes.w} stroke={fill} />
          </>
        )}
      </g>
      <circle
        cx={circle.cx}
        cy={circle.cy}
        r={circle.r}
        fill="none"
        stroke={ring}
        strokeWidth={circle.stroke}
      />
      <path
        d={FLOW_LOGO.play}
        fill={variant === "mark" ? ring : fill}
        stroke={variant === "mark" ? ring : fill}
        strokeWidth={5}
        strokeLinejoin="round"
      />
    </svg>
  );
}
