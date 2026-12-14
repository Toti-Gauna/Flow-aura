/**
 * Tráiler de la sala de juegos para familias (~40 s): ¿Jugamos?, la tele de tablero y los
 * celulares de control, los juegos con el cuerpo, Garabato, las señas con Mora y Chapita y
 * cierre. Los tiempos de cada escena salen de estructura.json.
 */
import { Sequence, useCurrentFrame } from "remotion";

import { Cierre, AVISO_DEMO, AVISO_FLOW } from "./escenas/comun";
import { Apertura, Celulares, CELULARES, cortesCuerpo, Cuerpo, Garabato, Senas } from "./escenas/familia";
import { compas, guion, pulso } from "./guion";
import { Fuentes, Lienzo, Musica, Sfx } from "./montaje";
import { cuadroDeMarca } from "./piezas/clip";
import { AuraFondo, auraEn } from "./piezas/fondo";
import { Cortina } from "./piezas/transiciones";
import { AURA, auras, type Aura } from "./tema";

const G = guion("AuraFamiliaTrailer");
const desde = (id: string) => G.escena(id).desde;

const ESCENAS: Record<string, () => React.JSX.Element> = {
  apertura: Apertura,
  celulares: Celulares,
  cuerpo: Cuerpo,
  garabato: Garabato,
  senas: Senas,
  cierre: () => (
    <Cierre
      remate="Aura, en familia."
      resaltar={["familia"]}
      aura={auras.juego!}
      avisos={[AVISO_FLOW, AVISO_DEMO, "Señas en borrador, pendientes de revisión con la comunidad sorda."]}
    />
  ),
};

const AURA_ESCENA: Record<string, Aura> = {
  apertura: auras.juego!,
  celulares: ["#7b5cff", "#22d3ee", "#f59e0b"],
  cuerpo: auras.juego!,
  garabato: ["#7b5cff", "#e040fb", "#22d3ee"],
  senas: auras.senas!,
  cierre: AURA,
};

function pasosAura(): [number, Aura][] {
  const pasos: [number, Aura][] = [];
  for (const e of G.escenas) {
    if (e.id === "cuerpo") {
      for (const c of cortesCuerpo()) pasos.push([e.desde + c.en + 2, c.aura]);
    } else {
      pasos.push([e.desde + (e.desde === 0 ? 0 : 8), AURA_ESCENA[e.id]!]);
    }
  }
  return pasos;
}
const PASOS = pasosAura();

const CORTINAS: { escena: string; aura: Aura }[] = [
  { escena: "celulares", aura: auras.juego! },
  { escena: "garabato", aura: ["#7b5cff", "#e040fb", "#22d3ee"] },
  { escena: "senas", aura: auras.senas! },
  { escena: "cierre", aura: auras.juego! },
];

export function AuraFamiliaTrailer() {
  const f = useCurrentFrame();
  const aura = auraEn(f, PASOS);
  const cel = (m: string, tramo: 0 | 1) =>
    desde("celulares") + (tramo === 1 ? compas(2) : 0) + cuadroDeMarca("celulares-tv", m, CELULARES[tramo].desde, CELULARES[tramo].velocidad);
  return (
    <Lienzo>
      <Fuentes />
      <AuraFondo aura={aura} />
      {G.escenas.map((e) => {
        const Escena = ESCENAS[e.id]!;
        return (
          <Sequence key={e.id} name={e.id} from={e.desde} durationInFrames={e.duracion}>
            <Escena />
          </Sequence>
        );
      })}
      {CORTINAS.map((c) => (
        <Cortina key={c.escena} en={desde(c.escena) - 7} aura={c.aura} />
      ))}

      <Musica trailer="AuraFamiliaTrailer" />
      <Sfx sonido="golpe" en={3} volumen={0.8} />
      <Sfx sonido="subida" en={compas(1) - 14} volumen={0.4} />
      {CORTINAS.map((c) => (
        <Sfx key={c.escena} sonido="whoosh" en={desde(c.escena) - 9} volumen={0.55} />
      ))}
      <Sfx sonido="coin" en={cel("entra-lola", 0)} volumen={0.45} />
      <Sfx sonido="coin" en={cel("entra-tomi", 0)} volumen={0.45} />
      <Sfx sonido="select" en={cel("responde-lola", 1)} volumen={0.45} />
      <Sfx sonido="success" en={cel("responde-tomi", 1)} volumen={0.5} />
      {cortesCuerpo().map((c) => (
        <Sfx key={c.toma} sonido="golpe" en={desde("cuerpo") + c.en} volumen={0.5} />
      ))}
      <Sfx sonido="success" en={desde("garabato") + pulso(5) + 6 + Math.round(0.6 * 30)} volumen={0.5} />
      <Sfx sonido="brillo" en={desde("senas") + 4} volumen={0.4} />
      <Sfx sonido="brillo" en={desde("senas") + compas(2)} volumen={0.4} />
      <Sfx sonido="golpe" en={desde("cierre") + 30} volumen={0.7} />
      <Sfx sonido="brillo" en={desde("cierre") + 44} volumen={0.5} />
    </Lienzo>
  );
}

export const DURACION_FAMILIA = G.total;
