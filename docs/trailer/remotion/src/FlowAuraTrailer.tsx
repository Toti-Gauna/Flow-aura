/**
 * Tráiler de Flow Aura para quien mira (~50 s): marca, Inicio con el aura, la ficha, el
 * reproductor, TV en vivo, la misma app en tres pantallas, gestos, voz y cierre.
 * Los tiempos de cada escena salen de estructura.json (en compases de la música).
 */
import { Sequence, useCurrentFrame } from "remotion";

import { Cierre, AVISO_DEMO, AVISO_FLOW } from "./escenas/comun";
import { Ficha, FICHA, Gestos, Inicio, Marca, Pantallas, Reproductor, REPRODUCTOR, tarjetasInicio, AURAS_INICIO, Vivo, Voz, VOZ } from "./escenas/flow";
import { guion, pulso } from "./guion";
import { Fuentes, Lienzo, Musica, Sfx } from "./montaje";
import { cuadroDeMarca } from "./piezas/clip";
import { AuraFondo, auraEn } from "./piezas/fondo";
import { Cortina } from "./piezas/transiciones";
import { AURA, auras, type Aura } from "./tema";

const G = guion("FlowAuraTrailer");
const desde = (id: string) => G.escena(id).desde;

const ESCENAS: Record<string, () => React.JSX.Element> = {
  marca: Marca,
  inicio: Inicio,
  ficha: Ficha,
  reproductor: Reproductor,
  vivo: Vivo,
  pantallas: Pantallas,
  gestos: Gestos,
  voz: Voz,
  cierre: () => <Cierre remate="Mirá distinto." resaltar={["distinto"]} avisos={[AVISO_FLOW, AVISO_DEMO]} />,
};

/** Aura del fondo en cada escena (en Inicio sigue a la tarjeta que se recorre). */
const AURA_ESCENA: Record<string, Aura> = {
  marca: AURA,
  inicio: AURA,
  ficha: auras.cordillera!,
  reproductor: auras.neon!,
  vivo: auras.vivo!,
  pantallas: AURA,
  gestos: ["#00ddb3", "#34d399", "#22d3ee"],
  voz: ["#22d3ee", "#7b5cff", "#e040fb"],
  cierre: AURA,
};

function pasosAura(): [number, Aura][] {
  const pasos: [number, Aura][] = [];
  for (const e of G.escenas) {
    pasos.push([e.desde + (e.desde === 0 ? 0 : 8), AURA_ESCENA[e.id]!]);
    if (e.id === "inicio") {
      tarjetasInicio().forEach((c, i) => pasos.push([e.desde + c + 6, AURAS_INICIO[i]!]));
    }
  }
  return pasos;
}
const PASOS = pasosAura();

/** Bordes de escena que llevan cortina (los demás son cortes secos al pulso). */
const CORTINAS: { escena: string; aura: Aura }[] = [
  { escena: "inicio", aura: AURA },
  { escena: "reproductor", aura: auras.neon! },
  { escena: "pantallas", aura: AURA },
  { escena: "cierre", aura: AURA },
];

export function FlowAuraTrailer() {
  const f = useCurrentFrame();
  const aura = auraEn(f, PASOS);
  const r = (m: string) => desde("reproductor") + cuadroDeMarca("reproductor", m, REPRODUCTOR.desde, REPRODUCTOR.velocidad);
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

      <Musica trailer="FlowAuraTrailer" />
      {/* Marca */}
      <Sfx sonido="intro" en={2} volumen={0.5} />
      <Sfx sonido="golpe" en={30} volumen={0.8} />
      <Sfx sonido="brillo" en={44} volumen={0.5} />
      {/* Cortinas y cortes */}
      {CORTINAS.map((c) => (
        <Sfx key={c.escena} sonido="whoosh" en={desde(c.escena) - 9} volumen={0.55} />
      ))}
      {["ficha", "vivo", "gestos", "voz"].map((id) => (
        <Sfx key={id} sonido="golpe" en={desde(id)} volumen={0.45} />
      ))}
      {/* La interfaz */}
      {tarjetasInicio().map((c, i) => (
        <Sfx key={i} sonido="tick" en={desde("inicio") + c} volumen={0.35} />
      ))}
      <Sfx sonido="select" en={desde("ficha") + cuadroDeMarca("ficha", "reproducir", FICHA.desde, FICHA.velocidad)} volumen={0.5} />
      {["velocidad", "velocidad-elegida", "idioma", "doblaje", "subtitulos"].map((m) => (
        <Sfx key={m} sonido={m === "idioma" || m === "velocidad" ? "open" : "select"} en={r(m)} volumen={0.4} />
      ))}
      <Sfx sonido="open" en={desde("voz") + cuadroDeMarca("voz", "escucha", VOZ.desde, VOZ.velocidad)} volumen={0.45} />
      <Sfx sonido="success" en={desde("voz") + cuadroDeMarca("voz", "orden", VOZ.desde, VOZ.velocidad)} volumen={0.45} />
      <Sfx sonido="subida" en={desde("pantallas") + pulso(0)} volumen={0.35} />
      {/* Cierre */}
      <Sfx sonido="golpe" en={desde("cierre") + 30} volumen={0.7} />
      <Sfx sonido="brillo" en={desde("cierre") + 44} volumen={0.5} />
    </Lienzo>
  );
}

export const DURACION_FLOW = G.total;
