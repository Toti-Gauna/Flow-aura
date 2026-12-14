/**
 * Piezas de escena que usan los dos tráilers: un bloque de texto ubicado en el lienzo y la
 * placa final (logo, remate y avisos legales).
 */
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

import { CUADROS_POR_COMPAS, pulso } from "../guion";
import { Logo } from "../piezas/logo";
import { Nota, Palabras } from "../piezas/texto";
import { AURA, color, ease, fuente, type Aura } from "../tema";

/** Caja ubicada en el lienzo (px de 1920×1080). */
export function Caja({ x, y, ancho, children, style }: { x: number; y: number; ancho?: number; children: ReactNode; style?: CSSProperties }) {
  return <div style={{ position: "absolute", left: x, top: y, width: ancho, ...style }}>{children}</div>;
}

/** Aparece entre dos cuadros (y se va, si se da `hasta`). */
export function Tramo({ desde, hasta, children }: { desde: number; hasta?: number; children: ReactNode }) {
  const f = useCurrentFrame();
  if (f < desde || (hasta !== undefined && f >= hasta)) return null;
  return <>{children}</>;
}

export const AVISO_FLOW =
  "Prototipo de diseño no oficial, sin relación con Flow ni con sus dueños. Las marcas pertenecen a sus titulares.";
export const AVISO_DEMO =
  "Títulos, personas y catálogo son ficticios, de demostración. Imágenes reales de la app en modo demo.";

/** Placa final: logo que se escribe, remate y avisos. */
export function Cierre({ remate, resaltar, avisos, aura = AURA }: { remate: string; resaltar: string[]; avisos: string[]; aura?: Aura }) {
  const f = useCurrentFrame();
  const avisosEn = Math.round(CUADROS_POR_COMPAS * 0.75);
  const sube = interpolate(f, [pulso(5), pulso(7)], [0, -40], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.standard });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 44, transform: `translateY(${sube - 60}px)` }}>
        <Logo en={2} ancho={820} aura={aura} />
        <Palabras texto={remate} en={pulso(2)} tamano={84} resaltar={resaltar} aura={aura} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 70,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
        }}
      >
        {avisos.map((a, i) => (
          <Nota key={a} en={avisosEn + i * 4} style={{ fontSize: 23, textAlign: "center", maxWidth: 1500, color: i === 0 ? color.textSecondary : "#8a8aa0", fontFamily: fuente.texto }}>
            {a}
          </Nota>
        ))}
      </div>
    </AbsoluteFill>
  );
}
