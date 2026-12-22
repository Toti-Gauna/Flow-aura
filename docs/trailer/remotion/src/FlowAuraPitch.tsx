/**
 * Pitch de Flow Aura (~3 min 48 s, 16:9), en cuatro capítulos: el producto, cómo funciona,
 * cómo lo construimos y por qué Flow Aura. Cada escena dura un número de compases de la
 * música propia del pitch (estructura.json → FlowAuraPitch, 120 BPM: un compás = 2 s).
 * Textos en src/pitch/datos.ts; escenas en src/pitch/escenas.tsx.
 */
import { interpolate, Sequence, useCurrentFrame } from "remotion";

import { compas } from "./guion";
import { Fuentes, Lienzo, Musica, Sfx } from "./montaje";
import { AuraFondo, auraEn } from "./piezas/fondo";
import { Cortina } from "./piezas/transiciones";
import { CAPITULOS, DIAGRAMAS, FUNCIONES, PROMPTS } from "./pitch/datos";
import {
  Agentes,
  Apertura,
  Calidad,
  Capitulo,
  CierrePitch,
  Comparacion,
  DiagramaEscena,
  Funcion,
  Nube,
  Oportunidad,
  PromptEscena,
  Recibimiento,
  Repos,
  Roadmap,
  Solucion,
  Stack,
  Valor,
} from "./pitch/escenas";
import { AURA, auras, color, fuente, type Aura } from "./tema";

type CapId = keyof typeof CAPITULOS;

interface Escena {
  id: string;
  compases: number;
  render: () => React.JSX.Element;
  aura: Aura;
  /** Capítulo al que pertenece (para el indicador de arriba). */
  cap?: CapId;
  /** Placa de capítulo, apertura o cierre: sin indicador ni barra. */
  limpia?: boolean;
}

const AURAS_FUNCION: Aura[] = [auras.lumen!, AURA, auras.neon!, auras.vivo!, ["#00ddb3", "#34d399", "#22d3ee"], ["#22d3ee", "#7b5cff", "#e040fb"], auras.juego!, auras.fiordo!, auras.senas!];

const capitulo = (cap: CapId): Escena => ({ id: `cap-${cap}`, compases: 2, render: () => <Capitulo cap={CAPITULOS[cap]!} />, aura: AURA, cap, limpia: true });

const ESCENAS: Escena[] = [
  { id: "apertura", compases: 3, render: Apertura, aura: AURA, limpia: true },
  { id: "oportunidad", compases: 4, render: Oportunidad, aura: auras.noche! },
  { id: "solucion", compases: 4, render: Solucion, aura: AURA },
  capitulo("producto"),
  ...FUNCIONES.map((_, i): Escena => ({ id: `funcion-${i + 1}`, compases: 2, render: () => <Funcion i={i} />, aura: AURAS_FUNCION[i]!, cap: "producto" })),
  capitulo("funciona"),
  ...DIAGRAMAS.map((_, i): Escena => ({ id: `diagrama-${i + 1}`, compases: 4, render: () => <DiagramaEscena i={i} />, aura: [AURA, auras.latido!, auras.juego!, auras.senas!, ["#00ddb3", "#34d399", "#22d3ee"] as Aura][i]!, cap: "funciona" })),
  capitulo("construimos"),
  { id: "nube", compases: 5, render: Nube, aura: auras.noche!, cap: "construimos" },
  { id: "agentes", compases: 5, render: Agentes, aura: AURA, cap: "construimos" },
  { id: "repos", compases: 4, render: Repos, aura: auras.litoral!, cap: "construimos" },
  { id: "stack", compases: 4, render: Stack, aura: auras.latido!, cap: "construimos" },
  ...PROMPTS.map((_, i): Escena => ({ id: `prompt-${i + 1}`, compases: 2.5, render: () => <PromptEscena i={i} />, aura: auras.cordillera!, cap: "construimos" })),
  { id: "calidad", compases: 4.5, render: Calidad, aura: auras.noche!, cap: "construimos" },
  capitulo("porque"),
  { id: "valor", compases: 4, render: Valor, aura: auras.fiordo!, cap: "porque" },
  { id: "comparacion", compases: 5, render: Comparacion, aura: auras.neon!, cap: "porque" },
  { id: "roadmap", compases: 4, render: Roadmap, aura: auras.latido!, cap: "porque" },
  { id: "recibimiento", compases: 4, render: Recibimiento, aura: auras.litoral!, cap: "porque" },
  { id: "cierre", compases: 5, render: CierrePitch, aura: AURA, limpia: true },
];

/** Primer cuadro y duración de cada escena (los bordes caen en el compás exacto). */
const TRAMOS = (() => {
  let c = 0;
  return ESCENAS.map((e) => {
    const desde = compas(c);
    c += e.compases;
    return { ...e, desde, duracion: compas(c) - desde };
  });
})();

export const DURACION_PITCH = TRAMOS[TRAMOS.length - 1]!.desde + TRAMOS[TRAMOS.length - 1]!.duracion;

const PASOS: [number, Aura][] = TRAMOS.map((e, i) => [e.desde + (i === 0 ? 0 : 6), e.aura]);

/** Indicador de capítulo (arriba a la derecha), marca chica y barra de avance del video. */
function Cromo() {
  const f = useCurrentFrame();
  const actual = TRAMOS.findLast((e) => e.desde <= f) ?? TRAMOS[0]!;
  const visible = !actual.limpia;
  const cap = actual.cap ? CAPITULOS[actual.cap] : undefined;
  const entra = interpolate(f, [actual.desde, actual.desde + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const alfa = visible ? (TRAMOS[TRAMOS.indexOf(actual) - 1]?.limpia ? entra : 1) : 0;
  return (
    <>
      {cap ? (
        <div
          style={{
            position: "absolute",
            right: 120,
            top: 84,
            display: "flex",
            alignItems: "center",
            gap: 14,
            fontFamily: fuente.texto,
            fontSize: 20,
            fontWeight: 600,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: color.textSecondary,
            opacity: alfa,
          }}
        >
          <span style={{ color: AURA[0] }}>{cap.numero}</span>
          <span style={{ width: 28, height: 1, background: "rgba(255,255,255,0.3)" }} />
          {cap.titulo}
        </div>
      ) : null}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, background: "rgba(255,255,255,0.06)", opacity: alfa }}>
        <div style={{ width: `${(f / DURACION_PITCH) * 100}%`, height: "100%", background: `linear-gradient(90deg, ${AURA[0]}, ${AURA[1]}, ${AURA[2]})` }} />
      </div>
    </>
  );
}

export function FlowAuraPitch() {
  const f = useCurrentFrame();
  return (
    <Lienzo>
      <Fuentes />
      <AuraFondo aura={auraEn(f, PASOS)} fuerza={0.8} />
      {TRAMOS.map((e) => (
        <Sequence key={e.id} name={e.id} from={e.desde} durationInFrames={e.duracion}>
          <e.render />
        </Sequence>
      ))}
      <Cromo />
      {/* Cortina de luz al entrar a cada capítulo. */}
      {TRAMOS.filter((e) => e.id.startsWith("cap-")).map((e) => (
        <Cortina key={`c${e.id}`} en={e.desde - 7} duracion={14} aura={e.aura} />
      ))}
      <Musica trailer="FlowAuraPitch" volumen={0.5} />
      {TRAMOS.map((e, i) =>
        i === 0 ? null : (
          <Sfx
            key={`s${e.id}`}
            sonido={e.id.startsWith("cap-") ? "whoosh" : e.id.startsWith("prompt") ? "tick" : "select"}
            en={e.desde - (e.id.startsWith("cap-") ? 6 : 2)}
            volumen={e.id.startsWith("cap-") ? 0.4 : 0.22}
          />
        ),
      )}
      <Sfx sonido="intro" en={4} volumen={0.5} />
      <Sfx sonido="brillo" en={TRAMOS[TRAMOS.length - 1]!.desde + 36} volumen={0.4} />
      <Sfx sonido="success" en={TRAMOS[TRAMOS.length - 1]!.desde + 96} volumen={0.3} />
    </Lienzo>
  );
}
