import { useId } from "react";

import { cn } from "@/lib/utils/cn";

/** Corrimiento horizontal de "aura" dentro del wordmark (lo que ocupa "flow" más el espacio). */
const AURA_X = 344;

/**
 * Geometría del wordmark "flow aura": minúsculas de trazo redondeado sobre una misma altura
 * de x. "flow" va en un peso liviano y claro; "aura", más pesada y con el degradé de marca,
 * y su primera "a" es la marca: un anillo con el play adentro. El kerning está resuelto en
 * las coordenadas (el gancho de la "f" monta sobre la "l", la "r" se arrima a la "a").
 *
 * La comparten el logo, la intro animada y sus partículas 3D, así todos dibujan lo mismo.
 * `strokes`, `ring` y `play` son "aura" (lo que forman las partículas); `flow` va aparte.
 */
export const AURA_LOGO = {
  viewBox: "0 0 702 140",
  width: 702,
  height: 140,
  /** Grosor de los trazos de "aura". */
  stroke: 22,
  /** Trazos de "aura", en orden de escritura (el anillo de la primera "a" va aparte). */
  strokes: {
    a1Stem: "M427 54 V116",
    u: "M462 54 V84 C462 103 474 116 490 116 C506 116 518 103 518 84",
    uStem: "M518 54 V116",
    rStem: "M554 116 V54",
    rArm: "M554 84 C554 64 566 54 582 54 H588",
    a2Ring: "M681 85 A31 31 0 1 0 619 85 A31 31 0 1 0 681 85",
    a2Stem: "M681 54 V116",
  },
  /** La primera "a": anillo un poco más fino que las letras, para que respire el play. */
  ring: { cx: 52 + AURA_X, cy: 85, r: 31, stroke: 20 },
  /** Play dentro del anillo. */
  play: "M391 75 L391 95 L408 85 Z",
  /**
   * "flow": más liviana (trazo 16) y con los bordes exteriores alineados a la altura de x
   * de "aura". Ascendentes para la "f" y la "l"; la "w" son dos cuencos como la "u".
   */
  flow: {
    stroke: 16,
    strokes: {
      f: "M33 119 V47 A26 26 0 0 1 59 21",
      fBar: "M18 51 H55",
      l: "M85 21 V119",
      o: "M181 85 A34 34 0 1 0 113 85 A34 34 0 1 0 181 85",
      w1: "M209 51 V93 A26 26 0 0 0 261 93 V51",
      w2: "M261 93 A26 26 0 0 0 313 93 V51",
    },
  },
  /**
   * El aura de la marca sola (isotipo): dos arcos de luz que orbitan el anillo. En el
   * wordmark no van: a 20 px serían ruido.
   */
  halo: {
    stroke: 5,
    arcs: ["M350.1 111.5 A53 53 0 0 1 414.1 35.2", "M441.9 58.5 A53 53 0 0 1 422.5 130.9"],
  },
  /** Recuadro del isotipo (anillo + arcos). */
  markBox: { x: 334, y: 23, size: 124 },
} as const;

export const AURA_TEAL = "#00ddb3";
/** Degradé de marca: teal → cian → violeta (los colores por defecto del aura). */
export const AURA_GRADIENT = ["#00ddb3", "#22d3ee", "#7b5cff"] as const;
/** Color de "flow" sobre fondo oscuro. */
export const FLOW_INK = "#f5f5fa";

export interface AuraLogoProps {
  /** `wordmark`: "flow aura" completo. `mark`: solo el anillo con play y su aura (favicon, nav compacta). */
  variant?: "wordmark" | "mark";
  /** `gradient`: "flow" claro y "aura" con el degradé de marca. `solid`: todo en `currentColor`. */
  tone?: "solid" | "gradient";
  /**
   * Barrido de luz que recorre el logo cada tanto (solo `transform`, recortado a la forma
   * de las letras; sin sombras). Se apaga con movimiento reducido y en equipos `lite`.
   */
  animated?: boolean;
  /** Texto accesible. Vacío: decorativo. */
  title?: string;
  className?: string;
}

/**
 * Logo de Flow Aura dibujado en SVG: escala sin pérdida (nítido a 20 px y a tamaño hero) y
 * hereda el color con `tone="solid"`.
 */
export function AuraLogo({
  variant = "wordmark",
  tone = "gradient",
  animated = false,
  title = "Flow Aura",
  className,
}: AuraLogoProps) {
  const id = useId().replace(/:/g, "");
  const gradient = tone === "gradient";
  const mark = variant === "mark";
  const aura = gradient ? `url(#${id}-aura)` : "currentColor";
  const { ring, flow, halo, markBox } = AURA_LOGO;
  const viewBox = mark
    ? `${markBox.x} ${markBox.y} ${markBox.size} ${markBox.size}`
    : AURA_LOGO.viewBox;

  const shape = (ink: { flow: string; aura: string }) => (
    <>
      {!mark && (
        <g
          fill="none"
          stroke={ink.flow}
          strokeWidth={flow.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {Object.values(flow.strokes).map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      )}
      <g fill="none" stroke={ink.aura} strokeLinecap="round" strokeLinejoin="round">
        {!mark &&
          Object.values(AURA_LOGO.strokes).map((d) => (
            <path key={d} d={d} strokeWidth={AURA_LOGO.stroke} />
          ))}
        <circle cx={ring.cx} cy={ring.cy} r={ring.r} strokeWidth={ring.stroke} />
        {mark && (
          <>
            <path d={halo.arcs[0]} strokeWidth={halo.stroke} strokeOpacity={0.75} />
            <path d={halo.arcs[1]} strokeWidth={halo.stroke} strokeOpacity={0.4} />
          </>
        )}
      </g>
      <path
        d={AURA_LOGO.play}
        fill={ink.aura}
        stroke={ink.aura}
        strokeWidth={5}
        strokeLinejoin="round"
      />
    </>
  );

  return (
    <svg
      viewBox={viewBox}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title || undefined}
      className={cn("h-auto", tone === "solid" && "text-[#00ddb3]", className)}
    >
      <defs>
        {gradient && (
          // En coordenadas del dibujo: los trazos rectos no tienen ancho y el gradiente se
          // perdería. En el isotipo el degradé entero entra en el anillo.
          <linearGradient
            id={`${id}-aura`}
            gradientUnits="userSpaceOnUse"
            x1={mark ? 346 : 355}
            y1={mark ? 40 : 60}
            x2={mark ? 446 : 692}
            y2={mark ? 130 : 110}
          >
            <stop offset="0%" stopColor={AURA_GRADIENT[0]} />
            <stop offset="52%" stopColor={AURA_GRADIENT[1]} />
            <stop offset="100%" stopColor={AURA_GRADIENT[2]} />
          </linearGradient>
        )}
        {animated && (
          <>
            <linearGradient id={`${id}-sweep`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="white" stopOpacity="0" />
              <stop offset="50%" stopColor="white" stopOpacity="0.9" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </linearGradient>
            <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width="702" height="140">
              {shape({ flow: "white", aura: "white" })}
            </mask>
          </>
        )}
      </defs>
      {shape({ flow: gradient ? FLOW_INK : "currentColor", aura })}
      {animated && (
        <g mask={`url(#${id}-mask)`} className="motion-reduce:hidden lite:hidden">
          <rect
            x={-140}
            y={0}
            width={120}
            height={140}
            fill={`url(#${id}-sweep)`}
            className="animate-logo-sweep"
          />
        </g>
      )}
    </svg>
  );
}
