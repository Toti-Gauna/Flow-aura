/**
 * Escenas de FlowAuraTrailer (para quien mira). Los cuadros son relativos a cada escena;
 * los tiempos de la app salen de las marcas de cada toma (public/footage/*.json).
 */
import type { ReactNode } from "react";
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from "remotion";

import { compas, pulso } from "../guion";
import { Clip, cuadroDeMarca, marca } from "../piezas/clip";
import { alfa, auraEn } from "../piezas/fondo";
import { Logo } from "../piezas/logo";
import { Celular, Monitor, Tele, Ventana } from "../piezas/marcos";
import { Chip, Nota, Palabras, Rotulo } from "../piezas/texto";
import { Acercar, avance, Destello } from "../piezas/transiciones";
import { AURA, auras, color, ease, type Aura } from "../tema";
import { Caja } from "./comun";

/** Entrada de un marco: sube, se enfoca y se acomoda (el "enter" de la app, en grande). */
export function entrada(f: number, en: number, dur = 16) {
  const t = avance(f, en, en + dur, ease.emphasized);
  return { t, escala: 0.9 + 0.1 * t, dy: (1 - t) * 90, blur: (1 - t) * 12, opacidad: Math.min(1, t * 1.6), rotX: (1 - t) * 12 };
}

/* ---------- 1. Marca ---------- */

export function Marca() {
  const f = useCurrentFrame();
  const sube = interpolate(f, [compas(1) - 6, compas(1) + 8], [0, -60], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.standard });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: `translateY(${sube}px)` }}>
        <Logo en={4} ancho={1000} />
      </div>
      <Caja x={0} y={640} ancho={1920}>
        <Palabras texto="TV en vivo y on demand, con luz propia." en={compas(1)} tamano={62} peso={600} resaltar={["luz", "propia"]} />
      </Caja>
      <Destello en={30} fuerza={0.35} />
    </AbsoluteFill>
  );
}

/* ---------- 2. Inicio: cada título tiñe la pantalla ---------- */

export const INICIO = { desde: 5.07, velocidad: 1.1 };
/** Cuadros (relativos a la escena) en que el puntero pasa por cada tarjeta. */
export function tarjetasInicio() {
  return (["tarjeta1", "tarjeta2", "tarjeta3", "tarjeta4"] as const).map((m) => cuadroDeMarca("inicio", m, INICIO.desde, INICIO.velocidad));
}
export const AURAS_INICIO: Aura[] = [auras.lumen!, auras.frecuencia!, auras.litoral!, auras.latido!];

export function auraInicio(f: number): Aura {
  const t = tarjetasInicio();
  return auraEn(f, [[0, AURA], ...t.map((c, i) => [c + 6, AURAS_INICIO[i]!] as const)]);
}

export function Inicio() {
  const f = useCurrentFrame();
  const e = entrada(f, 0, 18);
  const aura = auraInicio(f);
  return (
    <AbsoluteFill>
      <Caja x={0} y={64} ancho={1920}>
        <Palabras texto="Cada título trae su luz." en={4} sale={compas(2) - 8} tamano={76} resaltar={["luz"]} aura={aura} />
      </Caja>
      <Caja x={0} y={64} ancho={1920}>
        <Palabras texto="y la pantalla se tiñe con ella." en={compas(2)} tamano={76} resaltar={["tiñe"]} aura={aura} />
      </Caja>
      <Ventana
        x={960}
        y={622 + e.dy}
        ancho={1420}
        escala={e.escala * interpolate(f, [0, compas(4)], [1, 1.035])}
        rotX={e.rotX + 3}
        rotY={interpolate(f, [0, compas(4)], [-4, 4])}
        blur={e.blur}
        opacidad={e.opacidad}
        aura={aura}
        halo={1.25}
      >
        <Clip toma="inicio" desde={INICIO.desde} velocidad={INICIO.velocidad} />
      </Ventana>
    </AbsoluteFill>
  );
}

/* ---------- 3. Ficha ---------- */

export const FICHA = { desde: 0.2, velocidad: 1 };

export function Ficha() {
  const f = useCurrentFrame();
  const e = entrada(f, 0, 16);
  const clic = cuadroDeMarca("ficha", "reproducir", FICHA.desde, FICHA.velocidad);
  const aura = auras.cordillera!;
  return (
    <AbsoluteFill>
      <Caja x={110} y={340} ancho={600}>
        <Rotulo en={2} aura={aura}>
          La ficha
        </Rotulo>
        <div style={{ height: 26 }} />
        <Palabras texto="Una ficha simple." en={4} tamano={74} alinear="left" />
        <div style={{ height: 8 }} />
        <Palabras texto="Un botón: Reproducir." en={pulso(3)} tamano={74} alinear="left" resaltar={["Reproducir"]} aura={aura} />
      </Caja>
      <Ventana x={1310 - e.dy * 0.4} y={560} ancho={1080} escala={e.escala} rotY={-14 + e.rotX * 0.3} rotX={4} blur={e.blur} opacidad={e.opacidad} aura={aura} halo={1.2}>
        <Acercar
          puntos={[
            { f: 0, escala: 1, fx: 10, fy: 60 },
            { f: clic - 10, escala: 1.55, fx: 6, fy: 66 },
            { f: compas(2), escala: 1.62, fx: 6, fy: 66 },
          ]}
        >
          <Clip toma="ficha" desde={FICHA.desde} velocidad={FICHA.velocidad} />
        </Acercar>
      </Ventana>
    </AbsoluteFill>
  );
}

/* ---------- 4. Reproductor ---------- */

export const REPRODUCTOR = { desde: 1.4, velocidad: 1.2 };

export function Reproductor() {
  const f = useCurrentFrame();
  const e = entrada(f, 0, 14);
  const c = (m: string) => cuadroDeMarca("reproductor", m, REPRODUCTOR.desde, REPRODUCTOR.velocidad);
  const aura = auras.neon!;
  return (
    <AbsoluteFill>
      <Ventana x={960} y={600 + e.dy} ancho={1500} escala={e.escala} rotX={e.rotX + 2} blur={e.blur} opacidad={e.opacidad} aura={aura} halo={1.2}>
        <Acercar
          puntos={[
            { f: 0, escala: 1.0, fx: 90, fy: 90 },
            { f: c("velocidad") + 4, escala: 1.6, fx: 92, fy: 88 },
            { f: c("velocidad-elegida") + 18, escala: 1.6, fx: 92, fy: 88 },
            { f: c("idioma") - 4, escala: 1.0, fx: 90, fy: 90 },
            { f: c("idioma") + 14, escala: 1.45, fx: 92, fy: 92 },
            { f: compas(4), escala: 1.5, fx: 92, fy: 92 },
          ]}
        >
          <Clip toma="reproductor" desde={REPRODUCTOR.desde} velocidad={REPRODUCTOR.velocidad} />
        </Acercar>
      </Ventana>
      <Caja x={0} y={46} ancho={1920}>
        <Palabras texto="Velocidad a tu ritmo." en={4} sale={c("idioma") - 10} tamano={72} resaltar={["ritmo"]} aura={aura} />
      </Caja>
      <Caja x={0} y={46} ancho={1920}>
        <Palabras texto="Doblaje y subtítulos, a un toque." en={c("idioma") - 2} tamano={72} resaltar={["Doblaje", "subtítulos"]} aura={aura} />
      </Caja>
      <Caja x={210} y={470}>
        <Sequence from={c("velocidad-elegida")} layout="none">
          <SalidaChip hasta={c("idioma") - 12 - c("velocidad-elegida")}>
            <Chip aura={aura} tamano={40}>
              1,5x
            </Chip>
          </SalidaChip>
        </Sequence>
      </Caja>
    </AbsoluteFill>
  );
}

function SalidaChip({ hasta, children }: { hasta: number; children: ReactNode }) {
  const f = useCurrentFrame();
  const o = interpolate(f, [hasta, hasta + 8], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <div style={{ opacity: o }}>{children}</div>;
}

/* ---------- 5. En vivo ---------- */

export const VIVO = { desde: 0.7, velocidad: 1.2 };

export function Vivo() {
  const f = useCurrentFrame();
  const e = entrada(f, 0, 14);
  const aura = auras.vivo!;
  const pulsoVivo = 0.55 + 0.45 * Math.abs(Math.sin((f / 15) * Math.PI));
  return (
    <AbsoluteFill>
      <Ventana x={1230} y={560 + e.dy} ancho={1180} escala={e.escala} rotY={-12} rotX={e.rotX + 3} blur={e.blur} opacidad={e.opacidad} aura={aura} halo={1.1}>
        <Clip toma="vivo" desde={VIVO.desde} velocidad={VIVO.velocidad} />
      </Ventana>
      <Caja x={100} y={370} ancho={540}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 14, padding: "10px 22px", borderRadius: 999, background: alfa(color.live, 0.16), border: `1.5px solid ${alfa(color.live, 0.7)}`, color: "#ffd7de", fontFamily: "Inter", fontWeight: 700, fontSize: 24, letterSpacing: "0.18em", opacity: avance(f, 2, 12) }}>
          <span style={{ width: 12, height: 12, borderRadius: 12, background: color.live, opacity: pulsoVivo }} />
          EN VIVO
        </div>
        <div style={{ height: 30 }} />
        <Palabras texto="TV en vivo, canal por canal." en={6} tamano={72} alinear="left" resaltar={["vivo"]} aura={aura} />
      </Caja>
    </AbsoluteFill>
  );
}

/* ---------- 6. Pantallas: la misma app en todos lados ---------- */

export function Pantallas() {
  const f = useCurrentFrame();
  const tv = entrada(f, 0, 16);
  const pc = entrada(f, pulso(2), 16);
  const cel = entrada(f, pulso(4), 16);
  const deriva = interpolate(f, [0, compas(4)], [0, 1]);
  return (
    <AbsoluteFill>
      <Caja x={0} y={54} ancho={1920}>
        <Palabras texto="La misma app." en={4} sale={compas(2) - 8} tamano={76} resaltar={["misma"]} />
      </Caja>
      <Caja x={0} y={54} ancho={1920}>
        <Palabras texto="En el celu, la compu y la tele." en={compas(2)} tamano={76} resaltar={["celu", "compu", "tele"]} />
      </Caja>
      <Tele x={1010} y={500 + tv.dy} ancho={1120} escala={tv.escala * (1 + deriva * 0.03)} rotX={tv.rotX} blur={tv.blur} opacidad={tv.opacidad} halo={1.1}>
        <Clip toma="tele" desde={0.6} velocidad={1.1} />
      </Tele>
      <Monitor x={480 - deriva * 14} y={690 + pc.dy} ancho={760} escala={pc.escala} rotY={14} rotX={pc.rotX} blur={pc.blur} opacidad={pc.opacidad} aura={auras.cordillera!} halo={0.9}>
        <Clip toma="inicio" desde={0} velocidad={1} />
      </Monitor>
      <Celular x={1560 + deriva * 14} y={680 + cel.dy} alto={680} escala={cel.escala} rotY={-14} rotX={cel.rotX} blur={cel.blur} opacidad={cel.opacidad} aura={auras.neon!} halo={0.9}>
        <Clip toma="celular" desde={0.3} velocidad={1} />
      </Celular>
    </AbsoluteFill>
  );
}

/* ---------- 7. Gestos ---------- */

export function Gestos() {
  const f = useCurrentFrame();
  const e = entrada(f, 0, 14);
  const aura: Aura = ["#00ddb3", "#34d399", "#22d3ee"];
  const corte = pulso(3);
  return (
    <AbsoluteFill>
      <Ventana x={1240} y={560 + e.dy} ancho={1180} escala={e.escala} rotY={-12} rotX={e.rotX + 3} blur={e.blur} opacidad={e.opacidad} aura={aura} halo={1.2}>
        <Sequence durationInFrames={corte}>
          <Clip toma="gestos" desde={0.2} velocidad={1} />
        </Sequence>
        <Sequence from={corte}>
          <Clip toma="gestos" desde={marca("gestos", "paso2", -0.5)} velocidad={1.25} />
        </Sequence>
      </Ventana>
      <Caja x={100} y={390} ancho={560}>
        <Palabras texto="Manejala con la mano." en={4} tamano={78} alinear="left" resaltar={["mano"]} aura={aura} />
        <div style={{ height: 26 }} />
        <Nota en={pulso(2)}>Con la cámara de la compu o de la tele. La imagen no sale del equipo.</Nota>
      </Caja>
    </AbsoluteFill>
  );
}

/* ---------- 8. Voz ---------- */

export const VOZ = { desde: 0.3, velocidad: 1.3 };

export function Voz() {
  const f = useCurrentFrame();
  const e = entrada(f, 0, 14);
  const aura: Aura = ["#22d3ee", "#7b5cff", "#e040fb"];
  const orden = cuadroDeMarca("voz", "orden", VOZ.desde, VOZ.velocidad);
  return (
    <AbsoluteFill>
      <Ventana x={960} y={640 + e.dy} ancho={1380} escala={e.escala} rotX={e.rotX + 4} blur={e.blur} opacidad={e.opacidad} aura={aura} halo={1.2}>
        <Acercar
          puntos={[
            { f: 0, escala: 1.8, fx: 47, fy: 3 },
            { f: orden + 18, escala: 1.8, fx: 47, fy: 3 },
            { f: orden + 34, escala: 1.0, fx: 50, fy: 30 },
          ]}
        >
          <Clip toma="voz" desde={VOZ.desde} velocidad={VOZ.velocidad} />
        </Acercar>
      </Ventana>
      <Caja x={0} y={60} ancho={1920}>
        <Palabras texto="O pedíselo con la voz." en={4} tamano={80} resaltar={["voz"]} aura={aura} />
      </Caja>
      <Caja x={0} y={176} ancho={1920} style={{ display: "flex", justifyContent: "center" }}>
        <Chip en={orden - 6} aura={aura} tamano={32}>
          «Buscá comedias»
        </Chip>
      </Caja>
    </AbsoluteFill>
  );
}
