import { useId } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Geometría del wordmark "aura": trazos redondeados de grosor fijo, minúsculas de una sola
 * altura, y la primera "a" como anillo con play (la marca). La comparten el logo, la intro
 * animada y sus partículas 3D, así todos dibujan lo mismo.
 */
export const AURA_LOGO = {
  viewBox: "0 0 360 140",
  width: 360,
  height: 140,
  stroke: 22,
  /** Trazos de las letras, en orden de escritura (el anillo de la primera "a" va aparte). */
  strokes: {
    a1Stem: "M83 54 V116",
    u: "M118 54 V84 C118 103 130 116 146 116 C162 116 174 103 174 84",
    uStem: "M174 54 V116",
    rStem: "M210 116 V54",
    rArm: "M210 84 C210 64 222 54 238 54 H244",
    a2Ring: "M337 85 A31 31 0 1 0 275 85 A31 31 0 1 0 337 85",
    a2Stem: "M337 54 V116",
  },
  /** La primera "a": anillo un poco más fino que las letras, para que respire el play. */
  ring: { cx: 52, cy: 85, r: 31, stroke: 20 },
  /** Play dentro del anillo. */
  play: "M47 75 L47 95 L64 85 Z",
} as const;

export const AURA_TEAL = "#00ddb3";

export interface AuraLogoProps {
  /** `wordmark`: "aura" completo. `mark`: solo el anillo con play (favicon, nav compacta). */
  variant?: "wordmark" | "mark";
  /** `solid`: un solo color (`currentColor` si se pide). `gradient`: teal con volumen. */
  tone?: "solid" | "gradient";
  /** Texto accesible. Vacío: decorativo. */
  title?: string;
  className?: string;
}

/** Logo de Aura dibujado en SVG (escala sin pérdida, hereda el color con `tone="solid"`). */
export function AuraLogo({
  variant = "wordmark",
  tone = "gradient",
  title = "Aura",
  className,
}: AuraLogoProps) {
  const id = useId().replace(/:/g, "");
  const fill = tone === "gradient" ? `url(#${id}-fill)` : "currentColor";
  const ring = tone === "gradient" ? `url(#${id}-ring)` : "currentColor";
  const { ring: circle } = AURA_LOGO;
  const viewBox =
    variant === "mark"
      ? `${circle.cx - circle.r - 12} ${circle.cy - circle.r - 12} ${2 * (circle.r + 12)} ${2 * (circle.r + 12)}`
      : AURA_LOGO.viewBox;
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
          {/* En coordenadas del dibujo: los trazos rectos no tienen ancho y el gradiente se perdería. */}
          <linearGradient
            id={`${id}-fill`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="10"
            x2="0"
            y2="130"
          >
            <stop offset="0%" stopColor="#3ff5cf" />
            <stop offset="55%" stopColor={AURA_TEAL} />
            <stop offset="100%" stopColor="#00b894" />
          </linearGradient>
          {/* El anillo gira de claro a oscuro: el volumen del logo original. */}
          <linearGradient
            id={`${id}-ring`}
            gradientUnits="userSpaceOnUse"
            x1="20"
            y1="50"
            x2="87"
            y2="122"
          >
            <stop offset="0%" stopColor="#6dffe6" />
            <stop offset="45%" stopColor={AURA_TEAL} />
            <stop offset="100%" stopColor="#00594b" />
          </linearGradient>
        </defs>
      )}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={AURA_LOGO.stroke}>
        {variant === "wordmark" && (
          <>
            {Object.values(AURA_LOGO.strokes).map((d) => (
              <path key={d} d={d} stroke={fill} />
            ))}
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
        d={AURA_LOGO.play}
        fill={variant === "mark" ? ring : fill}
        stroke={variant === "mark" ? ring : fill}
        strokeWidth={5}
        strokeLinejoin="round"
      />
    </svg>
  );
}
