/**
 * Escenas de AuraFamiliaTrailer (para familias). Cuadros relativos a cada escena.
 */
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from "remotion";

import { compas, pulso } from "../guion";
import { Clip, cuadroDeMarca, marca } from "../piezas/clip";
import { Celular, Tele, Ventana } from "../piezas/marcos";
import { Chip, Nota, Palabras, Rotulo } from "../piezas/texto";
import { avance, Destello } from "../piezas/transiciones";
import { auras, ease, type Aura } from "../tema";
import type { Toma } from "../clips";
import { Caja, Tramo } from "./comun";
import { entrada } from "./flow";

const JUEGO = auras.juego!;

/* ---------- 1. Apertura ---------- */

export const SALA = { desde: 0.2, velocidad: 1.3 };

export function Apertura() {
  const f = useCurrentFrame();
  const e = entrada(f, compas(1), 18);
  const sale = interpolate(f, [compas(1) - 8, compas(1) + 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.exit });
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - sale, transform: `scale(${1 + sale * 0.15})` }}>
        <Palabras texto="¿Jugamos?" en={3} tamano={210} peso={800} resaltar={["¿Jugamos?"]} aura={JUEGO} escalon={0} />
      </AbsoluteFill>
      <Destello en={4} aura={JUEGO} fuerza={0.4} />
      <Tramo desde={compas(1) - 2}>
        <Caja x={0} y={60} ancho={1920}>
          <Palabras texto="La sala de juegos de la familia." en={compas(1) + 4} tamano={74} resaltar={["familia"]} aura={JUEGO} />
        </Caja>
        <Tele x={960} y={620 + e.dy} ancho={1300} escala={e.escala} rotX={e.rotX + 2} blur={e.blur} opacidad={e.opacidad} aura={JUEGO} halo={1.2}>
          <Sequence from={compas(1)}>
            <Clip toma="sala" desde={SALA.desde} velocidad={SALA.velocidad} />
          </Sequence>
        </Tele>
      </Tramo>
    </AbsoluteFill>
  );
}

/* ---------- 2. La tele es el tablero, los celulares el control ---------- */

/** Dos tramos de la misma grabación: la sala (entran los jugadores) y una pregunta. */
export const CELULARES = [
  { desde: 0.8, velocidad: 1.4 },
  { desde: 9.5, velocidad: 1.2 },
] as const;

function TomaCelulares({ toma }: { toma: Toma }) {
  return (
    <>
      <Sequence durationInFrames={compas(2)}>
        <Clip toma={toma} desde={CELULARES[0].desde} velocidad={CELULARES[0].velocidad} />
      </Sequence>
      <Sequence from={compas(2)}>
        <Clip toma={toma} desde={CELULARES[1].desde} velocidad={CELULARES[1].velocidad} />
      </Sequence>
    </>
  );
}

export function Celulares() {
  const f = useCurrentFrame();
  const tv = entrada(f, 0, 16);
  const c1 = entrada(f, cuadroDeMarca("celulares-tv", "entra-lola", CELULARES[0].desde, CELULARES[0].velocidad) - 10, 14);
  const c2 = entrada(f, cuadroDeMarca("celulares-tv", "entra-tomi", CELULARES[0].desde, CELULARES[0].velocidad) - 10, 14);
  const aura: Aura = ["#7b5cff", "#22d3ee", "#f59e0b"];
  return (
    <AbsoluteFill>
      <Caja x={0} y={48} ancho={1920}>
        <Palabras texto="La tele es el tablero." en={4} sale={compas(2) - 8} tamano={72} resaltar={["tablero"]} aura={aura} />
      </Caja>
      <Caja x={0} y={48} ancho={1920}>
        <Palabras texto="Los celulares, el control." en={compas(2)} tamano={72} resaltar={["control"]} aura={aura} />
      </Caja>
      <Caja x={0} y={146} ancho={1920}>
        <Tramo desde={0} hasta={compas(2) - 4}>
          <Nota en={pulso(3)} style={{ textAlign: "center" }}>
            Escaneás el QR o ponés el código. Sin instalar nada.
          </Nota>
        </Tramo>
      </Caja>
      <Tele x={760} y={600 + tv.dy} ancho={1160} escala={tv.escala} rotY={6} rotX={tv.rotX + 2} blur={tv.blur} opacidad={tv.opacidad} aura={aura} halo={1.1}>
        <TomaCelulares toma="celulares-tv" />
      </Tele>
      <Celular x={1470} y={700 + c1.dy} alto={580} escala={c1.escala} rotY={-12} rotZ={-3} rotX={c1.rotX} blur={c1.blur} opacidad={c1.opacidad} aura={auras.neon!} halo={0.8}>
        <TomaCelulares toma="celulares-cel1" />
      </Celular>
      <Celular x={1712} y={730 + c2.dy} alto={580} escala={c2.escala} rotY={-12} rotZ={3} rotX={c2.rotX} blur={c2.blur} opacidad={c2.opacidad} aura={auras.latido!} halo={0.8}>
        <TomaCelulares toma="celulares-cel2" />
      </Celular>
    </AbsoluteFill>
  );
}

/* ---------- 3. Con el cuerpo ---------- */

/** Cortes al pulso: juego, cuántos pulsos dura y desde qué segundo de su toma arranca. */
export const JUEGOS_CUERPO: { toma: Toma; nombre: string; pulsos: number; desde: number; aura: Aura }[] = [
  { toma: "vuelo", nombre: "Vuelo", pulsos: 4, desde: 3.6, aura: ["#22d3ee", "#7b5cff", "#00ddb3"] },
  { toma: "autos", nombre: "Autos", pulsos: 4, desde: 3.4, aura: ["#f59e0b", "#e040fb", "#22d3ee"] },
  { toma: "guantes", nombre: "Guantes", pulsos: 2, desde: 5.6, aura: ["#ff3b5c", "#f59e0b", "#7b5cff"] },
  { toma: "esquive", nombre: "Esquive", pulsos: 2, desde: 6.6, aura: ["#22d3ee", "#3b82f6", "#e040fb"] },
  { toma: "sable", nombre: "Sable", pulsos: 4, desde: 5.4, aura: ["#00ddb3", "#e040fb", "#22d3ee"] },
];

export function cortesCuerpo() {
  let p = 0;
  return JUEGOS_CUERPO.map((j) => {
    const corte = { ...j, en: pulso(p), dur: pulso(p + j.pulsos) - pulso(p) };
    p += j.pulsos;
    return corte;
  });
}

export function Cuerpo() {
  const f = useCurrentFrame();
  const e = entrada(f, 0, 12);
  const cortes = cortesCuerpo();
  const actual = [...cortes].reverse().find((c) => f >= c.en) ?? cortes[0]!;
  return (
    <AbsoluteFill>
      <Ventana x={960} y={600 + e.dy} ancho={1460} escala={e.escala * interpolate(f, [actual.en, actual.en + actual.dur], [1.0, 1.025])} rotX={e.rotX + 2} blur={e.blur} opacidad={e.opacidad} aura={actual.aura} halo={1.25}>
        {cortes.map((c) => (
          <Sequence key={c.toma} from={c.en} durationInFrames={c.dur}>
            <Clip toma={c.toma} desde={c.desde} />
          </Sequence>
        ))}
      </Ventana>
      {cortes.map((c) => (
        <Sequence key={c.toma} from={c.en} durationInFrames={c.dur}>
          <Caja x={262} y={944}>
            <Chip aura={c.aura} tamano={30}>
              {c.nombre}
            </Chip>
          </Caja>
        </Sequence>
      ))}
      <Caja x={0} y={56} ancho={1920}>
        <Palabras texto="Y tu cuerpo es el control." en={4} tamano={80} resaltar={["cuerpo"]} aura={actual.aura} />
      </Caja>
      {cortes.slice(1).map((c) => (
        <Destello key={c.toma} en={c.en} duracion={6} aura={c.aura} fuerza={0.3} />
      ))}
    </AbsoluteFill>
  );
}

/* ---------- 4. Garabato ---------- */

/** El dibujo en cámara rápida y después el acierto, a velocidad real. */
export const GARABATO = { desde: marca("garabato-dibuja", "dibuja", 0), velocidad: 3.2, aciertoDesde: marca("garabato-dibuja", "acierta", -0.6) };

function TomaGarabato({ toma }: { toma: Toma }) {
  const rapido = pulso(5) + 6;
  return (
    <>
      <Sequence durationInFrames={rapido}>
        <Clip toma={toma} desde={GARABATO.desde} velocidad={GARABATO.velocidad} />
      </Sequence>
      <Sequence from={rapido}>
        <Clip toma={toma} desde={GARABATO.aciertoDesde} />
      </Sequence>
    </>
  );
}

export function Garabato() {
  const f = useCurrentFrame();
  const a = entrada(f, 0, 14);
  const b = entrada(f, pulso(1), 14);
  const aura: Aura = ["#7b5cff", "#e040fb", "#22d3ee"];
  return (
    <AbsoluteFill>
      <Caja x={0} y={66} ancho={1920}>
        <Palabras texto="Dibujá y adiviná, cada uno en su pantalla." en={4} tamano={68} resaltar={["Dibujá", "adiviná"]} aura={aura} />
      </Caja>
      <Ventana x={505} y={600 + a.dy} ancho={880} escala={a.escala} rotY={10} rotX={a.rotX + 2} blur={a.blur} opacidad={a.opacidad} aura={aura} halo={0.9}>
        <TomaGarabato toma="garabato-dibuja" />
      </Ventana>
      <Ventana x={1415} y={600 + b.dy} ancho={880} escala={b.escala} rotY={-10} rotX={b.rotX + 2} blur={b.blur} opacidad={b.opacidad} aura={auras.latido!} halo={0.9}>
        <TomaGarabato toma="garabato-adivina" />
      </Ventana>
      <Caja x={330} y={1000}>
        <Chip en={6} aura={aura} tamano={24}>
          Dibuja Ana
        </Chip>
      </Caja>
      <Caja x={1240} y={1000}>
        <Chip en={pulso(1) + 6} aura={auras.latido!} tamano={24}>
          Adivina Beto
        </Chip>
      </Caja>
    </AbsoluteFill>
  );
}

/* ---------- 5. Señas ---------- */

function Tarjeta({ toma, nombre, en, sale, aura }: { toma: Toma; nombre: string; en: number; sale?: number; aura: Aura }) {
  const f = useCurrentFrame();
  const e = entrada(f, en, 16);
  const s = sale === undefined ? 0 : avance(f, sale, sale + 12, ease.exit);
  if (f < en - 1 || s >= 1) return null;
  return (
    <>
      <Ventana x={620 - s * 120} y={560 + e.dy} ancho={600} alto={720} escala={e.escala * (1 - s * 0.08)} rotY={8} rotX={e.rotX} blur={e.blur + s * 10} opacidad={e.opacidad * (1 - s)} aura={aura} halo={1.3}>
        <Sequence from={en}>
          <Clip toma={toma} desde={Math.max(0, marca(toma, "senas", -0.15))} />
        </Sequence>
      </Ventana>
      <Caja x={420} y={950} style={{ opacity: 1 - s }}>
        <Chip en={en + 8} aura={aura} tamano={28}>
          {nombre}
        </Chip>
      </Caja>
    </>
  );
}

export function Senas() {
  const aura = auras.senas!;
  return (
    <AbsoluteFill>
      <Tarjeta toma="senas-mora" nombre="Mora" en={0} sale={compas(2) - 8} aura={["#8b5cf6", "#e040fb", "#22d3ee"]} />
      <Tarjeta toma="senas-chapita" nombre="Chapita" en={compas(2) - 4} aura={["#00ddb3", "#fbbf24", "#22d3ee"]} />
      <Caja x={1020} y={300} ancho={800}>
        <Rotulo en={2} aura={aura}>
          Señas
        </Rotulo>
        <div style={{ height: 26 }} />
        <Palabras texto="Señas para chicas y chicos sordos." en={4} tamano={74} alinear="left" resaltar={["Señas"]} aura={aura} />
        <div style={{ height: 14 }} />
        <Palabras texto="Con Mora y Chapita." en={pulso(4)} tamano={74} alinear="left" resaltar={["Mora", "Chapita"]} aura={aura} />
        <div style={{ height: 40 }} />
        <Nota en={pulso(6)} style={{ fontSize: 27 }}>
          Señas en borrador, pendientes de revisión con la comunidad sorda. No es LSA certificada ni reemplaza a un intérprete.
        </Nota>
      </Caja>
    </AbsoluteFill>
  );
}
