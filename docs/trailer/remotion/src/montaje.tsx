/**
 * Lo que comparten los dos tráilers: las tipografías, la música (con su "agachada" debajo de
 * la placa final) y los efectos de sonido.
 */
import { useEffect, useState } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  Html5Audio,
  interpolate,
  Sequence,
  staticFile,
} from "remotion";

import { guion, type TrailerId } from "./guion";

/** Inter y Outfit, las mismas de la app (copiadas en public/fonts). */
export function Fuentes() {
  const [handle] = useState(() => delayRender("Cargando tipografías"));
  useEffect(() => {
    const fuentes = [
      new FontFace("Inter", `url(${staticFile("fonts/inter-latin.woff2")}) format("woff2")`, {
        weight: "100 900",
      }),
      new FontFace("Outfit", `url(${staticFile("fonts/outfit-latin.woff2")}) format("woff2")`, {
        weight: "100 900",
      }),
    ];
    Promise.all(fuentes.map((f) => f.load()))
      .then((cargadas) => {
        for (const f of cargadas) document.fonts.add(f);
        continueRender(handle);
      })
      .catch(() => continueRender(handle));
  }, [handle]);
  return null;
}

/**
 * La música de todo el tráiler. Entra con un fundido corto, se "agacha" donde lo pide
 * estructura.json (la placa final, para que se lea) y se apaga al final.
 */
export function Musica({ trailer, volumen = 0.68 }: { trailer: TrailerId; volumen?: number }) {
  const { musica, total, agachar } = guion(trailer);
  return (
    <Html5Audio
      src={staticFile(musica)}
      volume={(f) => {
        let v = volumen * interpolate(f, [0, 6], [0, 1], { extrapolateRight: "clamp" });
        for (const a of agachar) {
          v *= interpolate(f, [a.desde - 6, a.desde + 6, a.hasta], [1, a.nivel, a.nivel], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
        }
        return v * interpolate(f, [total - 24, total], [1, 0], { extrapolateLeft: "clamp" });
      }}
    />
  );
}

/** Efectos sintetizados por tools/musica.mjs (los de la interfaz salen de lib/sound de la app). */
export type SonidoId =
  | "whoosh"
  | "golpe"
  | "brillo"
  | "subida"
  | "tick"
  | "select"
  | "open"
  | "success"
  | "coin"
  | "intro";

/** Un efecto que suena en el cuadro `en` (relativo a la escena o secuencia que lo contiene). */
export function Sfx({ sonido, en, volumen = 0.7 }: { sonido: SonidoId; en: number; volumen?: number }) {
  return (
    <Sequence from={Math.max(0, en)} layout="none" name={`sfx ${sonido}`}>
      <Html5Audio src={staticFile(`audio/sfx-${sonido}.wav`)} volume={volumen} />
    </Sequence>
  );
}

/** Lienzo base de 1920×1080 con el fondo de la marca. */
export function Lienzo({ children }: { children: React.ReactNode }) {
  return <AbsoluteFill style={{ backgroundColor: "#07070b", overflow: "hidden" }}>{children}</AbsoluteFill>;
}
