/**
 * Pitch de Flow Aura (~2 min, 16:9): qué es, qué hay, cómo se hizo con agentes de IA, el stack,
 * los prompts, los números, el valor, el diferencial, el recibimiento y el cierre.
 * Textos en src/pitch/datos.ts; escenas en src/pitch/escenas.tsx.
 */
import { Html5Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";

import { Fuentes, Lienzo, Sfx } from "./montaje";
import { AuraFondo, auraEn } from "./piezas/fondo";
import { FUNCIONES, PROMPTS } from "./pitch/datos";
import { Agentes, Apertura, CierrePitch, Diferencial, Funcion, Idea, Numeros, PromptEscena, Recibimiento, Stack, Valor } from "./pitch/escenas";
import { AURA, auras, type Aura } from "./tema";

interface Escena {
  id: string;
  duracion: number;
  render: () => React.JSX.Element;
  aura: Aura;
}

const AURAS_FUNCION: Aura[] = [auras.lumen!, auras.neon!, auras.vivo!, ["#00ddb3", "#34d399", "#22d3ee"], auras.juego!, auras.senas!];

const ESCENAS: Escena[] = [
  { id: "apertura", duracion: 180, render: Apertura, aura: AURA },
  { id: "idea", duracion: 210, render: Idea, aura: auras.noche! },
  ...FUNCIONES.map((_, i) => ({ id: `funcion-${i + 1}`, duracion: 120, render: () => <Funcion i={i} />, aura: AURAS_FUNCION[i]! })),
  { id: "agentes", duracion: 330, render: Agentes, aura: AURA },
  { id: "stack", duracion: 300, render: Stack, aura: auras.latido! },
  ...PROMPTS.map((_, i) => ({ id: `prompt-${i + 1}`, duracion: 150, render: () => <PromptEscena i={i} />, aura: auras.cordillera! })),
  { id: "numeros", duracion: 210, render: Numeros, aura: auras.noche! },
  { id: "valor", duracion: 210, render: Valor, aura: auras.fiordo! },
  { id: "diferencial", duracion: 240, render: Diferencial, aura: auras.neon! },
  { id: "recibimiento", duracion: 240, render: Recibimiento, aura: auras.litoral! },
  { id: "cierre", duracion: 210, render: CierrePitch, aura: AURA },
];

const DESDE: number[] = [];
let acumulado = 0;
for (const e of ESCENAS) {
  DESDE.push(acumulado);
  acumulado += e.duracion;
}
export const DURACION_PITCH = acumulado;

const PASOS: [number, Aura][] = ESCENAS.map((e, i) => [DESDE[i]! + (i === 0 ? 0 : 6), e.aura]);

/** La música de los dos tráilers encadenada con fundidos (dura menos que el pitch). */
const TEMAS = [
  { src: "audio/flow-aura-musica.wav", cuadros: 1575 },
  { src: "audio/aura-familia-musica.wav", cuadros: 1275 },
  { src: "audio/flow-aura-musica.wav", cuadros: 1575 },
];
const FUNDIDO = 30;

function Musica({ volumen = 0.42 }: { volumen?: number }) {
  let inicio = 0;
  return (
    <>
      {TEMAS.map((t, i) => {
        const desde = inicio;
        const dur = Math.min(t.cuadros, DURACION_PITCH - desde);
        inicio += t.cuadros - FUNDIDO;
        if (dur <= 0) return null;
        const final = desde + dur >= DURACION_PITCH;
        return (
          <Sequence key={i} from={desde} durationInFrames={dur} layout="none" name={`música ${i + 1}`}>
            <Html5Audio
              src={staticFile(t.src)}
              volume={(f) =>
                volumen *
                interpolate(f, [0, i === 0 ? 6 : FUNDIDO], [0, 1], { extrapolateRight: "clamp" }) *
                interpolate(f, [dur - (final ? 45 : FUNDIDO), dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
              }
            />
          </Sequence>
        );
      })}
    </>
  );
}

export function FlowAuraPitch() {
  const f = useCurrentFrame();
  return (
    <Lienzo>
      <Fuentes />
      <AuraFondo aura={auraEn(f, PASOS)} fuerza={0.8} />
      {ESCENAS.map((e, i) => (
        <Sequence key={e.id} name={e.id} from={DESDE[i]} durationInFrames={e.duracion}>
          <e.render />
        </Sequence>
      ))}
      <Musica />
      {ESCENAS.map((e, i) => (i === 0 ? null : <Sfx key={`s${e.id}`} sonido={e.id.startsWith("prompt") ? "tick" : "whoosh"} en={DESDE[i]! - 4} volumen={0.32} />))}
      <Sfx sonido="intro" en={4} volumen={0.5} />
      <Sfx sonido="brillo" en={DESDE[ESCENAS.length - 1]! + 44} volumen={0.4} />
    </Lienzo>
  );
}
