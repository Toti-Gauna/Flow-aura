/**
 * Una toma grabada de la app. Se arranca desde una marca de la grabación (o un segundo) y
 * se puede acelerar. Si la escena dura más que lo que queda de toma, se congela el último cuadro.
 */
import type { CSSProperties } from "react";
import { Freeze, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";

import { tomas, type DatosToma, type Toma } from "../clips";
import { FPS } from "../guion";

export function datos(toma: Toma): DatosToma {
  return tomas[toma] as DatosToma;
}

/** Segundo de la toma donde está una marca (+ un corrimiento en segundos). */
export function marca(toma: Toma, nombre: string, mas = 0): number {
  const t = datos(toma).marcas[nombre];
  if (t === undefined) throw new Error(`La toma ${toma} no tiene la marca ${nombre}`);
  return t + mas;
}

/** Cuadro (del lienzo) en que una marca aparece, si la toma arranca en `desde` con `velocidad`. */
export function cuadroDeMarca(toma: Toma, nombre: string, desde: number, velocidad = 1): number {
  return Math.round(((marca(toma, nombre) - desde) * FPS) / velocidad);
}

export interface ClipProps {
  toma: Toma;
  /** Segundo de la toma en que arranca. */
  desde?: number;
  velocidad?: number;
  style?: CSSProperties;
  /** Encuadre: cover llena, contain muestra todo. */
  ajuste?: "cover" | "contain";
  /** Punto de anclaje del encuadre (object-position). */
  posicion?: string;
}

export function Clip({ toma, desde = 0, velocidad = 1, style, ajuste = "cover", posicion = "50% 50%" }: ClipProps) {
  const frame = useCurrentFrame();
  const d = datos(toma);
  const inicio = Math.max(0, Math.round(desde * FPS));
  const ultimo = d.cuadros - 2;
  // Cuadro de la fuente que toca ahora; si se pasa del final, se congela.
  const fuente = inicio + frame * velocidad;
  const video = (
    <OffthreadVideo
      src={staticFile(`footage/${toma}.mp4`)}
      trimBefore={inicio}
      playbackRate={velocidad}
      muted
      style={{ width: "100%", height: "100%", objectFit: ajuste, objectPosition: posicion, display: "block", ...style }}
    />
  );
  if (fuente >= ultimo) {
    return <Freeze frame={Math.floor((ultimo - inicio) / velocidad)}>{video}</Freeze>;
  }
  return video;
}
