/**
 * Transiciones y cámara. La cortina es una banda de luz del aura que barre la pantalla en
 * diagonal (tapa el corte justo en el pulso); el destello es un golpe de luz corto. La cámara
 * mueve y acerca lo que contiene entre puntos clave, con el easing de la app.
 */
import type { ReactNode } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

import { alfa } from "./fondo";
import { AURA, ease, type Aura } from "../tema";

/** 0→1 entre dos cuadros, con easing. */
export function avance(f: number, desde: number, hasta: number, easing = ease.standard): number {
  return interpolate(f, [desde, hasta], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });
}

/**
 * Banda de luz que cruza la pantalla. Tapa todo alrededor de `en + duracion / 2` (ahí va el corte).
 */
export function Cortina({ en, duracion = 14, aura = AURA }: { en: number; duracion?: number; aura?: Aura }) {
  const f = useCurrentFrame();
  if (f < en || f > en + duracion) return null;
  // La banda mide 2.8 pantallas; su centro negro (60 %) tapa todo entre la mitad - 1 y la
  // mitad + 1 de la duración. Entra rápido, se frena tapando y sale rápido.
  const m = duracion / 2;
  const left = interpolate(f, [en, en + m - 1, en + m + 1, en + duracion], [-310, -95, -85, 130], {
    easing: ease.standard,
  });
  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          top: "-40%",
          bottom: "-40%",
          left: `${left}%`,
          width: "280%",
          transform: "skewX(-18deg)",
          background: `linear-gradient(90deg, transparent 0%, ${alfa(aura[0], 0.95)} 11%, #07070b 20%, #07070b 80%, ${alfa(aura[2], 0.95)} 89%, transparent 100%)`,
        }}
      />
    </AbsoluteFill>
  );
}

/** Golpe de luz del color del aura (para marcar un acento). */
export function Destello({ en, duracion = 9, aura = AURA, fuerza = 0.55 }: { en: number; duracion?: number; aura?: Aura; fuerza?: number }) {
  const f = useCurrentFrame();
  if (f < en || f > en + duracion) return null;
  const a = interpolate(f, [en, en + 2, en + duracion], [0, fuerza, 0]);
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        background: `radial-gradient(ellipse at 50% 50%, ${alfa("#ffffff", a)} 0%, ${alfa(aura[1], a * 0.6)} 40%, transparent 75%)`,
        mixBlendMode: "screen",
      }}
    />
  );
}

export interface PuntoCamara {
  /** Cuadro (relativo a la escena). */
  f: number;
  escala?: number;
  /** Corrimiento en px del lienzo. */
  x?: number;
  y?: number;
  rot?: number;
}

/** Interpola la cámara entre puntos clave (con easing en cada tramo). */
export function camara(f: number, puntos: PuntoCamara[]): { escala: number; x: number; y: number; rot: number } {
  const p = puntos.map((q) => ({ f: q.f, escala: q.escala ?? 1, x: q.x ?? 0, y: q.y ?? 0, rot: q.rot ?? 0 }));
  if (f <= p[0]!.f) return p[0]!;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i]!;
    const b = p[i + 1]!;
    if (f <= b.f) {
      const t = avance(f, a.f, b.f, ease.standard);
      return {
        escala: a.escala + (b.escala - a.escala) * t,
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        rot: a.rot + (b.rot - a.rot) * t,
      };
    }
  }
  return p[p.length - 1]!;
}

/** Contenedor que se mueve con la cámara. El origen es el centro del lienzo. */
export function Camara({ puntos, children }: { puntos: PuntoCamara[]; children: ReactNode }) {
  const f = useCurrentFrame();
  const c = camara(f, puntos);
  return (
    <AbsoluteFill style={{ transform: `translate(${c.x}px, ${c.y}px) scale(${c.escala}) rotate(${c.rot}deg)`, transformOrigin: "50% 50%" }}>
      {children}
    </AbsoluteFill>
  );
}

export interface PuntoAcercar {
  f: number;
  escala: number;
  /** Foco del acercamiento, en % del contenido. */
  fx?: number;
  fy?: number;
}

/** Acerca el contenido (dentro de un marco) hacia un foco, entre puntos clave. */
export function Acercar({ puntos, children }: { puntos: PuntoAcercar[]; children: ReactNode }) {
  const f = useCurrentFrame();
  const c = camara(
    f,
    puntos.map((p) => ({ f: p.f, escala: p.escala, x: p.fx ?? 50, y: p.fy ?? 50 })),
  );
  return (
    <AbsoluteFill style={{ transform: `scale(${c.escala})`, transformOrigin: `${c.x}% ${c.y}%` }}>{children}</AbsoluteFill>
  );
}
