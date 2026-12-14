/**
 * Tipografía cinética. Las palabras entran de a una, con el "enter" de la app (suben, se
 * enfocan y aparecen) y se van hacia arriba. Las palabras resaltadas llevan el degradé del
 * aura en el relleno. Sin sombras: el contraste sale del fondo oscuro.
 */
import type { CSSProperties, ReactNode } from "react";
import { interpolate, useCurrentFrame } from "remotion";

import { alfa } from "./fondo";
import { AURA, color, ease, fuente, type Aura } from "../tema";

export function degradeTexto(aura: Aura = AURA): CSSProperties {
  return {
    backgroundImage: `linear-gradient(100deg, ${aura[0]} 0%, ${aura[1]} 52%, ${aura[2]} 100%)`,
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
  };
}

export interface PalabrasProps {
  texto: string;
  /** Cuadro (relativo a la secuencia) en que empieza a entrar. */
  en?: number;
  /** Cuadro en que se va (si no se da, se queda). */
  sale?: number;
  tamano?: number;
  peso?: number;
  /** Palabras (sin puntuación) que van con el degradé del aura. */
  resaltar?: string[];
  aura?: Aura;
  /** Cuadros entre palabra y palabra. */
  escalon?: number;
  alinear?: "left" | "center" | "right";
  ancho?: number;
  colorTexto?: string;
  familia?: string;
  /** Desplazamiento de entrada (px). */
  subida?: number;
  style?: CSSProperties;
}

const limpiar = (p: string) => p.toLowerCase().replace(/[.,:;!¡?¿«»"]/g, "");

export function Palabras({
  texto,
  en = 0,
  sale,
  tamano = 96,
  peso = 700,
  resaltar = [],
  aura = AURA,
  escalon = 2,
  alinear = "center",
  ancho,
  colorTexto = color.textPrimary,
  familia = fuente.display,
  subida = 0.45,
  style,
}: PalabrasProps) {
  const f = useCurrentFrame();
  const marcadas = new Set(resaltar.map(limpiar));
  const palabras = texto.split(" ");
  const salida = sale === undefined ? 0 : interpolate(f, [sale, sale + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.exit });
  return (
    <div
      style={{
        fontFamily: familia,
        fontSize: tamano,
        fontWeight: peso,
        lineHeight: 1.04,
        letterSpacing: "-0.025em",
        color: colorTexto,
        textAlign: alinear,
        width: ancho,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: alinear === "center" ? "center" : alinear === "right" ? "flex-end" : "flex-start",
        columnGap: "0.24em",
        rowGap: "0.02em",
        ...style,
      }}
    >
      {palabras.map((p, i) => {
        const t = interpolate(f, [en + i * escalon, en + i * escalon + 14], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: ease.emphasized,
        });
        const y = (1 - t) * tamano * subida - salida * tamano * 0.35;
        const desenfoque = (1 - t) * 14 + salida * 10;
        const resaltada = marcadas.has(limpiar(p));
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: t * (1 - salida),
              transform: `translateY(${y}px)`,
              filter: desenfoque > 0.1 ? `blur(${desenfoque}px)` : undefined,
              paddingBottom: "0.08em",
              ...(resaltada ? degradeTexto(aura) : null),
            }}
          >
            {p}
          </span>
        );
      })}
    </div>
  );
}

/** Rótulo chico en mayúsculas espaciadas, con un punto de color. */
export function Rotulo({ children, en = 0, aura = AURA, style }: { children: ReactNode; en?: number; aura?: Aura; style?: CSSProperties }) {
  const f = useCurrentFrame();
  const t = interpolate(f, [en, en + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.emphasized });
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 14,
        fontFamily: fuente.texto,
        fontSize: 22,
        fontWeight: 600,
        letterSpacing: "0.22em",
        textTransform: "uppercase",
        color: color.textSecondary,
        opacity: t,
        transform: `translateY(${(1 - t) * 14}px)`,
        ...style,
      }}
    >
      <span
        style={{
          width: 10,
          height: 10,
          borderRadius: 10,
          background: `linear-gradient(135deg, ${aura[0]}, ${aura[2]})`,
        }}
      />
      {children}
    </div>
  );
}

/** Píldora de vidrio (como los chips de la app): fondo translúcido y borde de luz. */
export function Chip({
  children,
  en = 0,
  aura = AURA,
  tamano = 30,
  style,
}: {
  children: ReactNode;
  en?: number;
  aura?: Aura;
  tamano?: number;
  style?: CSSProperties;
}) {
  const f = useCurrentFrame();
  const t = interpolate(f, [en, en + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.spring });
  return (
    <div
      style={{
        display: "inline-flex",
        padding: 1.5,
        borderRadius: 999,
        background: `linear-gradient(120deg, rgba(255,255,255,0.5), ${alfa(aura[1], 0.5)} 50%, ${alfa(aura[2], 0.7)})`,
        opacity: Math.min(1, t * 1.4),
        transform: `scale(${0.7 + 0.3 * t})`,
        ...style,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 12,
          padding: `${tamano * 0.42}px ${tamano * 0.9}px`,
          borderRadius: 999,
          background: `linear-gradient(180deg, rgba(30,30,48,0.92), rgba(14,14,22,0.94))`,
          fontFamily: fuente.texto,
          fontSize: tamano,
          fontWeight: 600,
          color: color.textPrimary,
          whiteSpace: "nowrap",
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Texto chico de apoyo (aclaraciones), en gris. */
export function Nota({ children, en = 0, style }: { children: ReactNode; en?: number; style?: CSSProperties }) {
  const f = useCurrentFrame();
  const t = interpolate(f, [en, en + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.standard });
  return (
    <div
      style={{
        fontFamily: fuente.texto,
        fontSize: 30,
        fontWeight: 500,
        lineHeight: 1.35,
        color: color.textSecondary,
        opacity: t,
        transform: `translateY(${(1 - t) * 12}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
