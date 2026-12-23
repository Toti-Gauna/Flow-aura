/**
 * Escenas del pitch de Flow Aura. Los textos salen de ./datos.ts; acá solo va el movimiento.
 * Los cuadros son relativos a cada escena (30 fps, lienzo de 1920×1080).
 */
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import { Caja } from "../escenas/comun";
import { entrada } from "../escenas/flow";
import { Clip } from "../piezas/clip";
import { alfa } from "../piezas/fondo";
import { Logo } from "../piezas/logo";
import { Celular, Tele } from "../piezas/marcos";
import { Chip, degradeTexto, Nota, Palabras, Rotulo } from "../piezas/texto";
import { avance, Destello } from "../piezas/transiciones";
import { AURA, color, ease, fuente, type Aura } from "../tema";
import {
  AGENTES,
  APERTURA,
  CALIDAD,
  CIERRE,
  COMPARACION,
  DIAGRAMAS,
  FUNCIONES,
  ML,
  NUBE,
  OPORTUNIDAD,
  PROMPTS,
  RECIBIMIENTO,
  REPOS,
  RESUMEN,
  ROADMAP,
  SEMANA,
  SOLUCION,
  STACK,
  VALOR,
  type Capitulo as DatosCapitulo,
} from "./datos";
import QR from "./qr.json";

/* ---------- Piezas comunes ---------- */

/** Todo se apaga en los últimos cuadros de la escena, para que el corte no sea seco. */
function Salida({ children, cuadros = 10 }: { children: ReactNode; cuadros?: number }) {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = avance(f, durationInFrames - cuadros, durationInFrames, ease.exit);
  return (
    <AbsoluteFill style={{ opacity: 1 - t, filter: t > 0.01 ? `blur(${t * 8}px)` : undefined, transform: `scale(${1 + t * 0.015})` }}>
      {children}
    </AbsoluteFill>
  );
}

/** Un empuje de cámara lento durante toda la escena: da vida a las placas quietas. */
function Empuje({ children, desde = 1, hasta = 1.03 }: { children: ReactNode; desde?: number; hasta?: number }) {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const s = interpolate(f, [0, durationInFrames], [desde, hasta]);
  return <AbsoluteFill style={{ transform: `scale(${s})` }}>{children}</AbsoluteFill>;
}

function Encabezado({ seccion, titulo, resaltar = [], en = 0, aura = AURA }: { seccion: string; titulo: string; resaltar?: string[]; en?: number; aura?: Aura }) {
  return (
    <>
      <Caja x={120} y={84}>
        <Rotulo en={en} aura={aura}>
          {seccion}
        </Rotulo>
      </Caja>
      <Caja x={120} y={126} ancho={1680}>
        <Palabras texto={titulo} en={en + 4} tamano={68} alinear="left" resaltar={resaltar} aura={aura} />
      </Caja>
    </>
  );
}

/** Tarjeta de vidrio con borde de luz (como las superficies de la app, sin sombras). */
function Tarjeta({
  children,
  en = 0,
  aura = AURA,
  style,
  punteada = false,
  clave = false,
  relleno = "28px 32px",
}: {
  children: ReactNode;
  en?: number;
  aura?: Aura;
  style?: CSSProperties;
  punteada?: boolean;
  clave?: boolean;
  relleno?: string;
}) {
  const f = useCurrentFrame();
  const t = avance(f, en, en + 16, ease.emphasized);
  const borde = clave
    ? `linear-gradient(120deg, ${aura[0]}, ${aura[1]} 50%, ${aura[2]})`
    : `linear-gradient(140deg, rgba(255,255,255,0.3), ${alfa(aura[1], 0.3)} 45%, ${alfa(aura[2], 0.45)})`;
  return (
    <div
      style={{
        position: "absolute",
        boxSizing: "border-box",
        padding: punteada ? 0 : clave ? 2 : 1.5,
        borderRadius: 24,
        background: punteada ? "transparent" : borde,
        border: punteada ? `2px dashed ${alfa(color.warning, 0.75)}` : undefined,
        opacity: Math.min(1, t * 1.5),
        transform: `translateY(${(1 - t) * 44}px) scale(${0.95 + 0.05 * t})`,
        filter: t < 0.99 ? `blur(${(1 - t) * 10}px)` : undefined,
        ...style,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          boxSizing: "border-box",
          borderRadius: 22,
          padding: relleno,
          overflow: "hidden",
          background: clave
            ? `linear-gradient(180deg, ${alfa(aura[2], 0.2)}, transparent 75%), #0d0d17`
            : "linear-gradient(180deg, rgba(30,30,48,0.86), rgba(12,12,20,0.92)), #0b0b13",
        }}
      >
        {/* Filo de luz arriba, como el vidrio de la app. */}
        <div style={{ position: "absolute", left: 24, right: 24, top: 0, height: 1, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent)" }} />
        {children}
      </div>
    </div>
  );
}

const textoTarjeta: CSSProperties = { fontFamily: fuente.texto, fontSize: 27, lineHeight: 1.38, color: color.textSecondary };
const tituloTarjeta: CSSProperties = { fontFamily: fuente.display, fontSize: 36, fontWeight: 700, lineHeight: 1.12, color: color.textPrimary, marginBottom: 12 };

/** Ícono de tilde en un círculo con el degradé. */
function Tilde({ tamano = 34 }: { tamano?: number }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 24 24" style={{ flex: "none" }}>
      <defs>
        <linearGradient id="tilde" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={AURA[0]} />
          <stop offset="100%" stopColor={AURA[2]} />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="11" fill="url(#tilde)" />
      <path d="M7 12.5 L10.5 16 L17 9" fill="none" stroke={color.bg} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- Apertura ---------- */

export function Apertura() {
  const f = useCurrentFrame();
  const sube = interpolate(f, [62, 84], [0, -80], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.standard });
  return (
    <Salida>
      <Empuje hasta={1.04}>
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div style={{ transform: `translateY(${sube}px)` }}>
            <Logo en={4} ancho={980} />
          </div>
        </AbsoluteFill>
        <Caja x={0} y={640} ancho={1920} style={{ display: "flex", justifyContent: "center" }}>
          <Rotulo en={64}>{APERTURA.rotulo}</Rotulo>
        </Caja>
        <Caja x={0} y={694} ancho={1920}>
          <Palabras texto={APERTURA.bajada} en={72} tamano={66} peso={600} resaltar={["deco", "Flow"]} />
        </Caja>
        <Caja x={0} y={800} ancho={1920}>
          <Nota en={96} style={{ fontSize: 28, textAlign: "center", color: color.textSecondary, fontFamily: fuente.texto }}>
            {APERTURA.portfolio}
          </Nota>
        </Caja>
      </Empuje>
      <Destello en={34} fuerza={0.3} />
    </Salida>
  );
}

/* ---------- La oportunidad ---------- */

export function Oportunidad() {
  const { durationInFrames } = useVideoConfig();
  const paso = Math.floor(durationInFrames / OPORTUNIDAD.frases.length);
  return (
    <Salida>
      <Caja x={0} y={250} ancho={1920} style={{ display: "flex", justifyContent: "center" }}>
        <Rotulo en={2}>{OPORTUNIDAD.seccion}</Rotulo>
      </Caja>
      {OPORTUNIDAD.frases.map((fr, i) => {
        const ultima = i === OPORTUNIDAD.frases.length - 1;
        return (
          <Caja key={fr.texto} x={200} y={ultima ? 400 : 420} ancho={1520}>
            <Palabras texto={fr.texto} en={6 + i * paso} sale={ultima ? undefined : (i + 1) * paso - 4} tamano={ultima ? 96 : 86} resaltar={fr.resaltar} escalon={2} />
          </Caja>
        );
      })}
    </Salida>
  );
}

/* ---------- La propuesta ---------- */

export function Solucion() {
  return (
    <Salida>
      <Caja x={120} y={110}>
        <Rotulo>{SOLUCION.seccion}</Rotulo>
      </Caja>
      <Caja x={120} y={160} ancho={1500}>
        <Palabras texto={SOLUCION.titulo} en={4} tamano={84} alinear="left" resaltar={SOLUCION.resaltar} />
      </Caja>
      {SOLUCION.pilares.map((p, i) => (
        <Tarjeta key={p.titulo} en={40 + i * 10} clave={i === 1} style={{ left: 120 + i * 570, top: 520, width: 540, height: 330 }} relleno="40px 40px">
          <div style={{ fontFamily: fuente.display, fontSize: 30, fontWeight: 700, ...degradeTexto() }}>{`0${i + 1}`}</div>
          <div style={{ ...tituloTarjeta, fontSize: 64, margin: "14px 0 18px" }}>{p.titulo}</div>
          <div style={{ ...textoTarjeta, fontSize: 30 }}>{p.texto}</div>
        </Tarjeta>
      ))}
    </Salida>
  );
}

/* ---------- Placa de capítulo ---------- */

export function Capitulo({ cap }: { cap: DatosCapitulo }) {
  const f = useCurrentFrame();
  const t = avance(f, 0, 22, ease.emphasized);
  const linea = avance(f, 8, 34, ease.standard);
  return (
    <Salida cuadros={8}>
      <Empuje desde={1.02} hasta={1}>
        <div
          style={{
            position: "absolute",
            left: 120,
            top: 250,
            fontFamily: fuente.display,
            fontSize: 420,
            fontWeight: 800,
            lineHeight: 1,
            letterSpacing: "-0.05em",
            WebkitTextStroke: `2px ${alfa(AURA[1], 0.55)}`,
            color: "transparent",
            opacity: t * 0.9,
            transform: `translateX(${(1 - t) * -80}px)`,
          }}
        >
          {cap.numero}
        </div>
        <Caja x={760} y={420} ancho={1100}>
          <Rotulo en={6}>{`Capítulo ${cap.numero}`}</Rotulo>
        </Caja>
        <Caja x={760} y={466} ancho={1100}>
          <Palabras texto={cap.titulo} en={10} tamano={112} alinear="left" resaltar={cap.titulo.split(" ").slice(-1)} />
        </Caja>
        <div style={{ position: "absolute", left: 760, top: 610, height: 3, width: 900 * linea, background: `linear-gradient(90deg, ${AURA[0]}, ${AURA[2]}, transparent)` }} />
        <Caja x={760} y={640} ancho={1100}>
          <Nota en={22} style={{ fontSize: 36, color: color.textSecondary, fontFamily: fuente.texto }}>
            {cap.bajada}
          </Nota>
        </Caja>
      </Empuje>
      <Destello en={10} fuerza={0.25} />
    </Salida>
  );
}

/* ---------- El producto: una función por escena ---------- */

export function Funcion({ i }: { i: number }) {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const fn = FUNCIONES[i]!;
  const e = entrada(f, 2, 18);
  const deriva = interpolate(f, [0, durationInFrames], [-3, 3]);
  const clip = <Clip toma={fn.toma} desde={fn.desde} velocidad={fn.velocidad} />;
  return (
    <Salida cuadros={8}>
      <Caja x={120} y={230}>
        <Rotulo en={2}>{`El producto · ${i + 1} de ${FUNCIONES.length}`}</Rotulo>
      </Caja>
      <Caja x={120} y={280} ancho={620}>
        <Palabras texto={fn.titulo} en={6} tamano={68} alinear="left" resaltar={fn.resaltar} />
      </Caja>
      <Caja x={120} y={500} ancho={640}>
        <Nota en={20} style={{ fontSize: 31, lineHeight: 1.42, color: color.textSecondary, fontFamily: fuente.texto }}>
          {fn.texto}
        </Nota>
      </Caja>
      <Caja x={120} y={690} ancho={660} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {fn.puntos.map((p, k) => {
          const tp = avance(f, 30 + k * 6, 44 + k * 6, ease.emphasized);
          return (
            <div key={p} style={{ display: "flex", alignItems: "center", gap: 16, opacity: tp, transform: `translateX(${(1 - tp) * -24}px)` }}>
              <Tilde tamano={30} />
              <span style={{ fontFamily: fuente.texto, fontSize: 28, fontWeight: 600, color: color.textPrimary }}>{p}</span>
            </div>
          );
        })}
      </Caja>
      {fn.vertical ? (
        <Celular x={1320} y={540 + e.dy} alto={880} escala={e.escala} rotY={deriva - 8} rotX={e.rotX} blur={e.blur} opacidad={e.opacidad} halo={1.2}>
          {clip}
        </Celular>
      ) : (
        <Tele x={1300} y={520 + e.dy} ancho={1040} escala={e.escala} rotY={deriva - 6} rotX={e.rotX + 2} blur={e.blur} opacidad={e.opacidad} halo={1.2}>
          {clip}
        </Tele>
      )}
    </Salida>
  );
}

/* ---------- Cómo funciona: diagramas de flujo ---------- */

const ALTO_NODO = 138;

/** Punto donde la recta del centro de `a` al de `b` sale del rectángulo de `a`. */
function borde(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sx = dx === 0 ? Infinity : a.w / 2 / Math.abs(dx);
  const sy = dy === 0 ? Infinity : a.h / 2 / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: a.x + dx * s, y: a.y + dy * s };
}

export function DiagramaEscena({ i }: { i: number }) {
  const f = useCurrentFrame();
  const d = DIAGRAMAS[i]!;
  const caja = (id: string) => {
    const n = d.nodos.find((x) => x.id === id)!;
    return { x: n.x, y: n.y, w: n.ancho ?? 320, h: n.texto ? ALTO_NODO : 84 };
  };
  // Cada nodo aparece cuando llega la primera flecha que lo apunta; los de origen, escalonados.
  const flechas = d.flechas.map(([a, b], k) => ({ a, b, en: 34 + k * 12 }));
  const aparece: Record<string, number> = {};
  let orden = 0;
  for (const n of d.nodos) {
    const entra = flechas.find((x) => x.b === n.id);
    aparece[n.id] = entra ? entra.en + 10 : 14 + orden++ * 6;
  }
  return (
    <Salida>
      <Encabezado seccion={`Cómo funciona · ${d.seccion}`} titulo={d.titulo} resaltar={d.resaltar} />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id={`flecha${i}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1920" y2="0">
            <stop offset="0%" stopColor={AURA[0]} />
            <stop offset="100%" stopColor={AURA[2]} />
          </linearGradient>
          <marker id={`punta${i}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={AURA[1]} />
          </marker>
        </defs>
        {flechas.map(({ a, b, en }) => {
          const A = caja(a);
          const B = caja(b);
          const p1 = borde(A, B);
          const p2 = borde(B, A);
          // Se separa un poco de los bordes para que la punta no toque la tarjeta.
          const largo = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          const ux = (p2.x - p1.x) / largo;
          const uy = (p2.y - p1.y) / largo;
          const x1 = p1.x + ux * 10;
          const y1 = p1.y + uy * 10;
          const x2 = p2.x - ux * 14;
          const y2 = p2.y - uy * 14;
          const l = Math.hypot(x2 - x1, y2 - y1);
          const t = avance(f, en, en + 14, ease.standard);
          const viaje = ((f - en - 14) % 50) / 50;
          return (
            <g key={`${a}-${b}`}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={`url(#flecha${i})`} strokeWidth={3} strokeDasharray={l} strokeDashoffset={l * (1 - t)} markerEnd={t > 0.95 ? `url(#punta${i})` : undefined} />
              {f > en + 14 ? <circle cx={x1 + (x2 - x1) * viaje} cy={y1 + (y2 - y1) * viaje} r={5} fill="#ffffff" opacity={0.85 * Math.sin(Math.PI * viaje)} /> : null}
            </g>
          );
        })}
      </svg>
      {d.nodos.map((n) => {
        const c = caja(n.id);
        return (
          <Tarjeta key={n.id} en={aparece[n.id]!} clave={n.clave} style={{ left: c.x - c.w / 2, top: c.y - c.h / 2, width: c.w, height: c.h }} relleno="18px 22px">
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%", textAlign: "center" }}>
              <div style={{ ...tituloTarjeta, fontSize: 29, marginBottom: n.texto ? 6 : 0, ...(n.clave ? degradeTexto() : null) }}>{n.titulo}</div>
              {n.texto ? <div style={{ ...textoTarjeta, fontSize: 22, lineHeight: 1.3 }}>{n.texto}</div> : null}
            </div>
          </Tarjeta>
        );
      })}
      {d.nota ? (
        <Caja x={0} y={950} ancho={1920} style={{ display: "flex", justifyContent: "center" }}>
          <Chip en={110} tamano={23} aura={[color.warning, color.warning, color.warning]}>
            {d.nota}
          </Chip>
        </Caja>
      ) : null}
    </Salida>
  );
}


/* ---------- Resumen del producto (la demo va en vivo) ---------- */

export function Resumen() {
  return (
    <Salida>
      <Encabezado seccion={RESUMEN.seccion} titulo={RESUMEN.titulo} resaltar={RESUMEN.resaltar} />
      {RESUMEN.items.map((it, i) => {
        const col = i % 3;
        const fila = Math.floor(i / 3);
        return (
          <Tarjeta key={it.titulo} en={14 + i * 5} clave={i === 4 || i === 7} style={{ left: 120 + col * 570, top: 268 + fila * 196, width: 540, height: 172 }} relleno="26px 30px">
            <div style={{ fontFamily: fuente.display, fontSize: 22, fontWeight: 800, letterSpacing: "0.08em", marginBottom: 10, ...degradeTexto() }}>{String(i + 1).padStart(2, "0")}</div>
            <div style={{ ...tituloTarjeta, fontSize: 34, marginBottom: 8 }}>{it.titulo}</div>
            <div style={{ ...textoTarjeta, fontSize: 24 }}>{it.texto}</div>
          </Tarjeta>
        );
      })}
      <Caja x={0} y={884} ancho={1920} style={{ display: "flex", justifyContent: "center" }}>
        <Chip en={70} tamano={26}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 12, height: 12, borderRadius: 12, background: "#ff4d6d" }} />
            {RESUMEN.demo}
          </span>
        </Chip>
      </Caja>
    </Salida>
  );
}

/* ---------- Machine learning ---------- */

export function MachineLearning() {
  return (
    <Salida>
      <Empuje hasta={1.02}>
        <Encabezado seccion={ML.seccion} titulo={ML.titulo} resaltar={ML.resaltar} />
        {ML.tarjetas.map((c, i) => (
          <Tarjeta key={c.etiqueta} en={16 + i * 14} clave style={{ left: 120 + i * 860, top: 290, width: 820, height: 500 }} relleno="40px 46px">
            <div style={{ fontFamily: fuente.display, fontSize: 24, fontWeight: 800, letterSpacing: "0.18em", marginBottom: 16, ...degradeTexto() }}>{c.etiqueta}</div>
            <div style={{ ...tituloTarjeta, fontSize: 54, marginBottom: 20 }}>{c.titulo}</div>
            <div style={{ ...textoTarjeta, fontSize: 29, marginBottom: 30 }}>{c.texto}</div>
            {c.puntos.map((p) => (
              <div key={p} style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
                <Tilde tamano={32} />
                <span style={{ fontFamily: fuente.texto, fontSize: 28, fontWeight: 600, color: color.textPrimary }}>{p}</span>
              </div>
            ))}
          </Tarjeta>
        ))}
        <Caja x={0} y={850} ancho={1920}>
          <Nota en={60} style={{ fontSize: 26, textAlign: "center", color: color.textSecondary, fontFamily: fuente.texto }}>
            {ML.nota}
          </Nota>
        </Caja>
      </Empuje>
    </Salida>
  );
}

/* ---------- Cómo lo construimos ---------- */

/** Claude Code en la nube con Opus: la app y el tráiler en paralelo, hasta el MVP en 1 día. */
export function Nube() {
  const f = useCurrentFrame();
  const xs = [520, 1400];
  const lineas: { x1: number; y1: number; x2: number; y2: number; en: number }[] = [];
  xs.forEach((x) => {
    lineas.push({ x1: 960, y1: 356, x2: x, y2: 410, en: 22 });
    lineas.push({ x1: x, y1: 482, x2: x, y2: 774, en: 40 });
    lineas.push({ x1: x, y1: 776, x2: 960, y2: 838, en: 92 });
  });
  const res = avance(f, 100, 118, ease.spring);
  return (
    <Salida>
      <Encabezado seccion={NUBE.seccion} titulo={NUBE.titulo} resaltar={NUBE.resaltar} />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="nube" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1920" y2="0">
            <stop offset="0%" stopColor={AURA[0]} />
            <stop offset="100%" stopColor={AURA[2]} />
          </linearGradient>
        </defs>
        {lineas.map((l, k) => {
          const largo = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
          const t = avance(f, l.en, l.en + 30, ease.standard);
          return <line key={k} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="url(#nube)" strokeWidth={3} strokeOpacity={0.75} strokeDasharray={largo} strokeDashoffset={largo * (1 - t)} />;
        })}
      </svg>
      <Tarjeta en={8} clave style={{ left: 960 - 330, top: 244, width: 660, height: 112 }} relleno="18px 26px">
        <div style={{ textAlign: "center" }}>
          <div style={{ ...tituloTarjeta, fontSize: 36, marginBottom: 6, ...degradeTexto() }}>{NUBE.origen.titulo}</div>
          <div style={{ ...textoTarjeta, fontSize: 22, whiteSpace: "nowrap" }}>{NUBE.origen.texto}</div>
        </div>
      </Tarjeta>
      {NUBE.carriles.map((c, i) => (
        <div key={c.titulo}>
          <Tarjeta en={26 + i * 4} style={{ left: xs[i]! - 320, top: 410, width: 640, height: 72 }} relleno="0 24px">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", gap: 14 }}>
              <span style={{ fontFamily: fuente.display, fontSize: 22, fontWeight: 800, color: AURA[i === 0 ? 0 : 2] }}>{`CARRIL ${i + 1}`}</span>
              <span style={{ ...tituloTarjeta, fontSize: 30, marginBottom: 0 }}>{c.titulo}</span>
            </div>
          </Tarjeta>
          {c.pasos.map((p, k) => (
            <Tarjeta key={p} en={46 + k * 14} style={{ left: xs[i]! - 280, top: 520 + k * 90, width: 560, height: 70 }} relleno="0 22px">
              <div style={{ display: "flex", alignItems: "center", height: "100%", gap: 16 }}>
                <Tilde tamano={28} />
                <span style={{ fontFamily: fuente.texto, fontSize: 26, fontWeight: 600, color: color.textPrimary }}>{p}</span>
              </div>
            </Tarjeta>
          ))}
        </div>
      ))}
      <Caja x={0} y={492} ancho={1920} style={{ display: "flex", justifyContent: "center" }}>
        <Chip en={60} tamano={22}>
          en paralelo
        </Chip>
      </Caja>
      <div
        style={{
          position: "absolute",
          left: 960 - 330,
          top: 840,
          width: 660,
          height: 150,
          borderRadius: 26,
          padding: 2,
          background: `linear-gradient(120deg, ${AURA[0]}, ${AURA[1]} 50%, ${AURA[2]})`,
          opacity: Math.min(1, res * 1.4),
          transform: `scale(${0.8 + 0.2 * res})`,
        }}
      >
        <div style={{ width: "100%", height: "100%", borderRadius: 24, background: `linear-gradient(180deg, ${alfa(AURA[1], 0.22)}, transparent 80%), #0d0d17`, display: "flex", alignItems: "center", justifyContent: "center", gap: 28 }}>
          <span style={{ fontFamily: fuente.display, fontSize: 104, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1, ...degradeTexto() }}>{NUBE.resultado.valor}</span>
          <span style={{ fontFamily: fuente.display, fontSize: 36, fontWeight: 700, lineHeight: 1.15, color: color.textPrimary, maxWidth: 300 }}>{NUBE.resultado.texto}</span>
        </div>
      </div>
      <Caja x={0} y={1010} ancho={1920}>
        <Nota en={120} style={{ fontSize: 22, textAlign: "center", color: color.textSecondary, fontFamily: fuente.texto }}>
          {NUBE.nota}
        </Nota>
      </Caja>
      <Destello en={102} fuerza={0.22} />
    </Salida>
  );
}

export function Agentes() {
  const f = useCurrentFrame();
  const cx = 960;
  const cy = 645;
  const nodos = AGENTES.nodos.map((n, i) => {
    const ang = (-90 + i * 45) * (Math.PI / 180);
    return { ...n, x: cx + Math.cos(ang) * 700, y: cy + Math.sin(ang) * 268, en: 40 + i * 10 };
  });
  return (
    <Salida>
      <Encabezado seccion={AGENTES.seccion} titulo={AGENTES.titulo} resaltar={AGENTES.resaltar} />
      <Caja x={120} y={214} ancho={1680}>
        <Nota en={16} style={{ fontSize: 28, color: color.textSecondary, fontFamily: fuente.texto }}>
          {AGENTES.bajada}
        </Nota>
      </Caja>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="linea" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1920" y2="0">
            <stop offset="0%" stopColor={AURA[0]} />
            <stop offset="100%" stopColor={AURA[2]} />
          </linearGradient>
        </defs>
        <ellipse cx={cx} cy={cy} rx={700} ry={268} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={2} strokeDasharray="6 10" />
        {nodos.map((n) => {
          const t = avance(f, n.en - 10, n.en + 8, ease.standard);
          const largo = Math.hypot(n.x - cx, n.y - cy);
          return (
            <line key={n.nombre} x1={cx} y1={cy} x2={n.x} y2={n.y} stroke="url(#linea)" strokeWidth={2.5} strokeOpacity={0.6} strokeDasharray={largo} strokeDashoffset={largo * (1 - t)} />
          );
        })}
        {nodos.map((n, k) => {
          if (f < n.en + 8) return null;
          const p = ((f - n.en + k * 7) % 54) / 54;
          return <circle key={`p${n.nombre}`} cx={cx + (n.x - cx) * p} cy={cy + (n.y - cy) * p} r={5} fill={AURA[1]} opacity={0.9 * Math.sin(Math.PI * p)} />;
        })}
      </svg>
      <Tarjeta en={20} clave style={{ left: cx - 250, top: cy - 82, width: 500, height: 164 }} relleno="26px 30px">
        <div style={{ textAlign: "center" }}>
          <div style={{ ...tituloTarjeta, fontSize: 48, ...degradeTexto() }}>{AGENTES.centro.nombre}</div>
          <div style={{ ...textoTarjeta, fontSize: 26 }}>{AGENTES.centro.rol}</div>
        </div>
      </Tarjeta>
      {nodos.map((n) => (
        <Tarjeta key={n.nombre} en={n.en} style={{ left: n.x - 210, top: n.y - 58, width: 420, height: 116 }} relleno="18px 24px">
          <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 23, fontWeight: 700, marginBottom: 8, whiteSpace: "nowrap", ...degradeTexto() }}>{n.nombre}</div>
          <div style={{ ...textoTarjeta, fontSize: 23 }}>{n.rol}</div>
        </Tarjeta>
      ))}
    </Salida>
  );
}

/** Marca de GitHub simplificada (un octágono con un punto): sin logos de terceros. */
function IconoRepo() {
  return (
    <svg width={40} height={40} viewBox="0 0 24 24" style={{ flex: "none" }}>
      <rect x="3" y="2" width="18" height="20" rx="3" fill="none" stroke={AURA[1]} strokeWidth="1.8" />
      <path d="M7 6 H17 M7 10 H17 M7 14 H13" stroke={color.textSecondary} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function Repos() {
  return (
    <Salida>
      <Encabezado seccion={REPOS.seccion} titulo={REPOS.titulo} resaltar={REPOS.resaltar} />
      {REPOS.repos.map((r, i) => (
        <Tarjeta key={r.nombre} en={14 + i * 10} clave={i === 0} style={{ left: 120, top: 280 + i * 200, width: 860, height: 176 }} relleno="26px 32px">
          <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 12 }}>
            <IconoRepo />
            <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 32, fontWeight: 700, color: color.textPrimary }}>{r.nombre}</span>
            <span
              style={{
                marginLeft: "auto",
                padding: "6px 16px",
                borderRadius: 999,
                border: `1px solid ${alfa(r.etiqueta === "Público" ? AURA[0] : color.warning, 0.7)}`,
                color: r.etiqueta === "Público" ? AURA[0] : color.warning,
                fontFamily: fuente.texto,
                fontSize: 20,
                fontWeight: 600,
              }}
            >
              {r.etiqueta}
            </span>
          </div>
          <div style={{ ...textoTarjeta, fontSize: 27 }}>{r.texto}</div>
        </Tarjeta>
      ))}
      <Caja x={1060} y={290} ancho={760}>
        <Rotulo en={40}>Documentación</Rotulo>
      </Caja>
      <Caja x={1060} y={340} ancho={760} style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        {REPOS.docs.map((d, k) => (
          <Chip key={d} en={46 + k * 3} tamano={24}>
            {d}
          </Chip>
        ))}
      </Caja>
      <Caja x={120} y={920} ancho={1680}>
        <Nota en={100} style={{ fontSize: 28, color: color.textSecondary, fontFamily: fuente.texto }}>
          {REPOS.pie}
        </Nota>
      </Caja>
    </Salida>
  );
}

export function Stack() {
  return (
    <Salida>
      <Encabezado seccion={STACK.seccion} titulo={STACK.titulo} resaltar={["stack"]} />
      {STACK.grupos.map((g, i) => {
        const col = i % 3;
        const fila = Math.floor(i / 3);
        const en = 14 + i * 8;
        return (
          <Tarjeta key={g.nombre} en={en} style={{ left: 120 + col * 570, top: 280 + fila * 300, width: 540, height: 270 }} relleno="30px 34px">
            <Rotulo en={en + 4} style={{ fontSize: 20, marginBottom: 22 }}>
              {g.nombre}
            </Rotulo>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {g.items.map((it, k) => (
                <Chip key={it} en={en + 10 + k * 4} tamano={25}>
                  {it}
                </Chip>
              ))}
            </div>
          </Tarjeta>
        );
      })}
      <Caja x={0} y={920} ancho={1920}>
        <Nota en={80} style={{ fontSize: 28, textAlign: "center", color: color.textSecondary, fontFamily: fuente.texto }}>
          {STACK.pie}
        </Nota>
      </Caja>
    </Salida>
  );
}

export function PromptEscena({ i }: { i: number }) {
  const f = useCurrentFrame();
  const p = PROMPTS[i]!;
  const t = avance(f, 0, 16, ease.emphasized);
  // Se escribe en los primeros ~3 s y queda para leer el resto.
  const letras = Math.floor(interpolate(f, [12, 90], [0, p.texto.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const cursor = Math.floor(f / 8) % 2 === 0;
  const tamano = p.texto.length > 240 ? 40 : 46;
  return (
    <Salida cuadros={8}>
      <Encabezado seccion={`Prompts del proyecto · ${i + 1} de ${PROMPTS.length}`} titulo="Lo que le pedimos a la IA, en limpio" resaltar={["IA"]} en={i === 0 ? 0 : -30} />
      <div
        style={{
          position: "absolute",
          left: 210,
          top: 290,
          width: 1500,
          padding: 1.5,
          borderRadius: 26,
          background: `linear-gradient(140deg, rgba(255,255,255,0.35), ${alfa(AURA[1], 0.4)} 45%, ${alfa(AURA[2], 0.55)})`,
          opacity: Math.min(1, t * 1.5),
          transform: `translateY(${(1 - t) * 60}px)`,
        }}
      >
        <div style={{ borderRadius: 24, minHeight: 440, background: "linear-gradient(180deg, rgba(24,24,38,0.95), rgba(10,10,16,0.96))", overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "22px 30px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
              <span key={c} style={{ width: 14, height: 14, borderRadius: 14, background: c, opacity: 0.85 }} />
            ))}
            <span style={{ marginLeft: 18, fontFamily: fuente.texto, fontSize: 24, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: color.textSecondary }}>
              {`Prompt ${String(i + 1).padStart(2, "0")} · ${p.etiqueta}`}
            </span>
          </div>
          <div style={{ display: "flex", gap: 24, padding: "38px 48px", fontFamily: fuente.texto, fontSize: tamano, lineHeight: 1.42, color: color.textPrimary }}>
            <span style={{ ...degradeTexto(), fontWeight: 800 }}>›</span>
            <span>
              {p.texto.slice(0, letras)}
              <span style={{ display: "inline-block", width: 3, height: tamano * 0.95, marginLeft: 4, verticalAlign: "text-bottom", background: AURA[1], opacity: cursor ? 1 : 0 }} />
            </span>
          </div>
        </div>
      </div>
      <Caja x={0} y={900} ancho={1920} style={{ display: "flex", justifyContent: "center", gap: 14 }}>
        {PROMPTS.map((_, k) => (
          <span key={k} style={{ width: k === i ? 46 : 14, height: 14, borderRadius: 14, background: k === i ? `linear-gradient(90deg, ${AURA[0]}, ${AURA[2]})` : "rgba(255,255,255,0.22)" }} />
        ))}
      </Caja>
    </Salida>
  );
}

export function Calidad() {
  const f = useCurrentFrame();
  return (
    <Salida>
      <Encabezado seccion={CALIDAD.seccion} titulo={CALIDAD.titulo} resaltar={CALIDAD.resaltar} />
      {CALIDAD.numeros.map((n, i) => {
        const col = i % 3;
        const fila = Math.floor(i / 3);
        const en = 14 + i * 7;
        const t = avance(f, en, en + 40, ease.standard);
        const ap = avance(f, en, en + 14, ease.emphasized);
        return (
          <div key={n.unidad} style={{ position: "absolute", left: 120 + col * 370, top: 300 + fila * 290, width: 350, opacity: ap, transform: `translateY(${(1 - ap) * 40}px)` }}>
            <div style={{ whiteSpace: "nowrap", fontFamily: fuente.display, fontSize: 112, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.04em", ...degradeTexto() }}>{`${n.antes}${Math.round(n.valor * t)}`}
              {n.despues ? <span style={{ fontSize: "0.42em", letterSpacing: "-0.02em" }}>{n.despues}</span> : null}
            </div>
            <div style={{ marginTop: 10, fontFamily: fuente.texto, fontSize: 29, fontWeight: 500, color: color.textSecondary }}>{n.unidad}</div>
          </div>
        );
      })}
      <Tarjeta en={40} style={{ left: 1240, top: 300, width: 560, height: 540 }} relleno="36px 38px">
        <Rotulo en={46} style={{ fontSize: 20, marginBottom: 30 }}>
          En cada cambio
        </Rotulo>
        <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
          {CALIDAD.controles.map((c, k) => {
            const tp = avance(f, 54 + k * 8, 68 + k * 8, ease.emphasized);
            return (
              <div key={c} style={{ display: "flex", alignItems: "flex-start", gap: 18, opacity: tp, transform: `translateX(${(1 - tp) * 24}px)` }}>
                <Tilde tamano={34} />
                <span style={{ fontFamily: fuente.texto, fontSize: 28, fontWeight: 600, lineHeight: 1.3, color: color.textPrimary }}>{c}</span>
              </div>
            );
          })}
        </div>
      </Tarjeta>
    </Salida>
  );
}

/* ---------- Por qué Flow Aura ---------- */

export function Valor() {
  return (
    <Salida>
      <Encabezado seccion={VALOR.seccion} titulo={VALOR.titulo} resaltar={VALOR.resaltar} />
      {VALOR.tarjetas.map((c, i) => (
        <Tarjeta key={c.titulo} en={14 + i * 9} clave={i === 0} style={{ left: 120 + (i % 3) * 570, top: 280 + Math.floor(i / 3) * 320, width: 540, height: 300 }} relleno="30px 34px">
          <div style={{ fontFamily: fuente.display, fontSize: 26, fontWeight: 700, marginBottom: 12, ...degradeTexto() }}>{`0${i + 1}`}</div>
          <div style={{ ...tituloTarjeta, fontSize: 34 }}>{c.titulo}</div>
          <div style={{ ...textoTarjeta, fontSize: 27 }}>{c.texto}</div>
        </Tarjeta>
      ))}
    </Salida>
  );
}

export function Comparacion() {
  const f = useCurrentFrame();
  const anchos = [360, 560, 760];
  const xs = [120, 120 + anchos[0]!, 120 + anchos[0]! + anchos[1]!];
  const alto = 92;
  const y0 = 300;
  const col = avance(f, 16, 34, ease.emphasized);
  return (
    <Salida>
      <Encabezado seccion={COMPARACION.seccion} titulo={COMPARACION.titulo} resaltar={COMPARACION.resaltar} />
      {/* La columna de Flow Aura va resaltada con un panel de vidrio y borde de aura. */}
      <div
        style={{
          position: "absolute",
          left: xs[2]! - 10,
          top: y0 - 16,
          width: anchos[2]! + 20,
          height: alto * (COMPARACION.filas.length + 1) + 32,
          borderRadius: 24,
          padding: 2,
          background: `linear-gradient(160deg, ${AURA[0]}, ${AURA[1]} 50%, ${AURA[2]})`,
          opacity: col,
          transform: `scaleY(${0.9 + 0.1 * col})`,
        }}
      >
        <div style={{ width: "100%", height: "100%", borderRadius: 22, background: `linear-gradient(180deg, ${alfa(AURA[2], 0.2)}, transparent 70%), #0d0d17` }} />
      </div>
      {COMPARACION.columnas.map((c, k) => (
        <div key={k} style={{ position: "absolute", left: xs[k]! + 24, top: y0 + 22, width: anchos[k]! - 48, fontFamily: fuente.texto, fontSize: 22, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: k === 2 ? AURA[0] : color.textSecondary, opacity: col }}>
          {c}
        </div>
      ))}
      {COMPARACION.filas.map((fila, r) => {
        const en = 30 + r * 12;
        const t = avance(f, en, en + 14, ease.emphasized);
        const y = y0 + alto * (r + 1);
        return (
          <div key={fila[0]} style={{ opacity: t, transform: `translateY(${(1 - t) * 20}px)` }}>
            <div style={{ position: "absolute", left: 120, top: y, width: 1680, height: 1, background: "rgba(255,255,255,0.08)" }} />
            {fila.map((celda, k) => (
              <div
                key={k}
                style={{
                  position: "absolute",
                  left: xs[k]! + 24,
                  top: y,
                  width: anchos[k]! - 48,
                  height: alto,
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  fontFamily: k === 0 ? fuente.display : fuente.texto,
                  fontSize: k === 0 ? 30 : 27,
                  fontWeight: k === 0 ? 700 : k === 2 ? 600 : 400,
                  color: k === 1 ? "#8a8aa0" : color.textPrimary,
                }}
              >
                {k === 2 ? <Tilde tamano={28} /> : null}
                {celda}
              </div>
            ))}
          </div>
        );
      })}
    </Salida>
  );
}

export function Roadmap() {
  const f = useCurrentFrame();
  const n = ROADMAP.pasos.length;
  const x0 = 220;
  const x1 = 1700;
  const y = 600;
  const linea = avance(f, 14, 70, ease.standard);
  return (
    <Salida>
      <Encabezado seccion={ROADMAP.seccion} titulo={ROADMAP.titulo} resaltar={ROADMAP.resaltar} />
      <div style={{ position: "absolute", left: x0, top: y - 2, width: (x1 - x0) * linea, height: 4, borderRadius: 4, background: `linear-gradient(90deg, ${AURA[0]}, ${AURA[1]}, ${AURA[2]})` }} />
      {ROADMAP.pasos.map((p, i) => {
        const x = x0 + ((x1 - x0) * i) / (n - 1);
        const en = 14 + (56 * i) / (n - 1);
        const t = avance(f, en, en + 12, ease.spring);
        const arriba = i % 2 === 0;
        return (
          <div key={p.titulo}>
            <div
              style={{
                position: "absolute",
                left: x - 22,
                top: y - 22,
                width: 44,
                height: 44,
                borderRadius: 44,
                background: color.bg,
                border: `3px solid ${AURA[i % 3]}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: fuente.display,
                fontSize: 20,
                fontWeight: 800,
                color: color.textPrimary,
                transform: `scale(${t})`,
              }}
            >
              {i + 1}
            </div>
            <Tarjeta en={en + 4} style={{ left: x - 165, top: arriba ? y - 250 : y + 60, width: 330, height: 190 }} relleno="24px 26px">
              <div style={{ ...tituloTarjeta, fontSize: 30 }}>{p.titulo}</div>
              <div style={{ ...textoTarjeta, fontSize: 24 }}>{p.texto}</div>
            </Tarjeta>
          </div>
        );
      })}
    </Salida>
  );
}

export function Recibimiento() {
  const marcar = RECIBIMIENTO.completar;
  return (
    <Salida>
      <Encabezado seccion={RECIBIMIENTO.seccion} titulo={RECIBIMIENTO.titulo} resaltar={["recibieron"]} />
      {RECIBIMIENTO.citas.map((c, i) => (
        <Tarjeta key={i} en={14 + i * 12} punteada={marcar} clave={i === 1} style={{ left: 120 + i * 570, top: RECIBIMIENTO.datos.length ? 290 : 360, width: 540, height: 380 }} relleno="40px 40px">
          <div style={{ fontFamily: fuente.display, fontSize: 130, lineHeight: 0.6, height: 70, ...degradeTexto() }}>“</div>
          <div style={{ fontFamily: fuente.display, fontSize: 54, fontWeight: 700, lineHeight: 1.15, color: color.textPrimary, minHeight: 160 }}>{c.texto}</div>
          <div style={{ ...textoTarjeta, fontSize: 28, marginTop: 18 }}>{`— ${c.autor}`}</div>
        </Tarjeta>
      ))}
      {RECIBIMIENTO.datos.map((d, i) => (
        <Tarjeta key={d.texto} en={50 + i * 10} punteada={marcar} style={{ left: 120 + i * 850, top: 680, width: 820, height: 170 }} relleno="30px 34px">
          <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
            <span style={{ fontFamily: fuente.display, fontSize: 92, fontWeight: 800, lineHeight: 1, ...degradeTexto() }}>{d.valor}</span>
            <span style={{ ...textoTarjeta, fontSize: 34 }}>{d.texto}</span>
          </div>
        </Tarjeta>
      ))}
      {marcar ? (
        <Caja x={0} y={920} ancho={1920} style={{ display: "flex", justifyContent: "center" }}>
          <Chip en={64} tamano={24} aura={[color.warning, color.warning, color.warning]}>
            Textos de ejemplo: completar con comentarios y datos reales antes de presentar
          </Chip>
        </Caja>
      ) : null}
    </Salida>
  );
}

/* ---------- Cierre con QR ---------- */

/** QR en módulos oscuros sobre blanco (así lo lee cualquier cámara). Aparece en barrido. */
function CodigoQR({ url, tamano, en }: { url: string; tamano: number; en: number }) {
  const f = useCurrentFrame();
  const filas = (QR as Record<string, string[]>)[url];
  if (!filas) throw new Error(`Falta el QR de ${url}: corré node tools/qr.mjs`);
  const n = filas.length;
  const margen = 3;
  const total = n + margen * 2;
  const t = avance(f, en, en + 24, ease.standard);
  const rects: ReactNode[] = [];
  filas.forEach((fila, y) => {
    for (let x = 0; x < n; x++) {
      if (fila[x] !== "1") continue;
      // Barrido en diagonal: cada módulo aparece cuando lo alcanza el frente.
      if ((x + y) / (2 * n) > t) continue;
      rects.push(<rect key={`${x}-${y}`} x={x + margen} y={y + margen} width={1.02} height={1.02} fill="#0b0b12" />);
    }
  });
  return (
    <svg width={tamano} height={tamano} viewBox={`0 0 ${total} ${total}`} shapeRendering="crispEdges" style={{ display: "block", borderRadius: 16, background: "#ffffff" }}>
      {rects}
    </svg>
  );
}

/* ---------- 1 semana ---------- */

export function Semana() {
  const f = useCurrentFrame();
  const v = avance(f, 10, 40, ease.spring);
  const t = avance(f, 30, 46, ease.emphasized);
  const p = SEMANA.prompt;
  const letras = Math.floor(interpolate(f, [56, 150], [0, p.texto.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const cursor = Math.floor(f / 8) % 2 === 0;
  // Los marcadores [entre corchetes] se ven como campos para completar.
  const partes = p.texto.slice(0, letras).split(/(\[[^\]]*\]?)/);
  return (
    <Salida>
      <Encabezado seccion={SEMANA.seccion} titulo={SEMANA.titulo} resaltar={SEMANA.resaltar} />
      <div style={{ position: "absolute", left: 120, top: 270, width: 700, opacity: Math.min(1, v * 1.4), transform: `scale(${0.85 + 0.15 * v})`, transformOrigin: "left center" }}>
        <div style={{ fontFamily: fuente.display, fontSize: 200, fontWeight: 800, letterSpacing: "-0.05em", lineHeight: 0.95, whiteSpace: "nowrap", ...degradeTexto() }}>
          1<span style={{ fontSize: "0.5em", letterSpacing: "-0.02em" }}> semana</span>
        </div>
        <div style={{ ...textoTarjeta, fontSize: 32, color: color.textPrimary, marginTop: 24, maxWidth: 640 }}>{SEMANA.bajada}</div>
      </div>
      <div style={{ position: "absolute", left: 120, top: 640, width: 700, display: "flex", flexWrap: "wrap", gap: 12 }}>
        {AGENTES.nodos.map((n, i) => (
          <Chip key={n.nombre} en={40 + i * 4} tamano={20}>
            <span style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{n.nombre}</span>
          </Chip>
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          left: 880,
          top: 270,
          width: 920,
          padding: 2,
          borderRadius: 26,
          background: `linear-gradient(120deg, ${AURA[0]}, ${AURA[1]} 50%, ${AURA[2]})`,
          opacity: Math.min(1, t * 1.5),
          transform: `translateY(${(1 - t) * 50}px)`,
        }}
      >
        <div style={{ borderRadius: 24, minHeight: 500, background: `linear-gradient(180deg, ${alfa(AURA[2], 0.14)}, transparent 60%), #0d0d17`, overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "22px 30px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
              <span key={c} style={{ width: 14, height: 14, borderRadius: 14, background: c, opacity: 0.85 }} />
            ))}
            <span style={{ marginLeft: 18, fontFamily: fuente.texto, fontSize: 22, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: color.textSecondary }}>{p.etiqueta}</span>
          </div>
          <div style={{ display: "flex", gap: 22, padding: "34px 42px", fontFamily: fuente.texto, fontSize: 38, lineHeight: 1.45, color: color.textPrimary }}>
            <span style={{ ...degradeTexto(), fontWeight: 800 }}>›</span>
            <span>
              {partes.map((x, k) =>
                x.startsWith("[") ? (
                  <span key={k} style={{ color: AURA[1], background: alfa(AURA[1], 0.14), borderRadius: 8, padding: "0 6px" }}>
                    {x}
                  </span>
                ) : (
                  <span key={k}>{x}</span>
                ),
              )}
              <span style={{ display: "inline-block", width: 3, height: 36, marginLeft: 4, verticalAlign: "text-bottom", background: AURA[1], opacity: cursor ? 1 : 0 }} />
            </span>
          </div>
        </div>
      </div>
      <Caja x={880} y={820} ancho={920}>
        <Nota en={150} style={{ fontSize: 26, color: color.textSecondary, fontFamily: fuente.texto }}>
          {SEMANA.nota}
        </Nota>
      </Caja>
      <Destello en={14} fuerza={0.2} />
    </Salida>
  );
}

export function CierrePitch() {
  const f = useCurrentFrame();
  const sube = interpolate(f, [70, 92], [0, -150], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.standard });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 210, display: "flex", flexDirection: "column", alignItems: "center", gap: 26, transform: `translateY(${sube}px)` }}>
        <Logo en={4} ancho={620} />
        <Palabras texto={CIERRE.remate} en={36} tamano={96} resaltar={["Gracias"]} />
        <Palabras texto={CIERRE.bajada} en={48} tamano={42} peso={500} colorTexto={color.textSecondary} escalon={1} />
      </div>
      {CIERRE.qrs.map((q, i) => (
        <Tarjeta key={q.url} en={88 + i * 8} clave={i === 0} style={{ left: 300 + i * 450, top: 470, width: 420, height: 420 }} relleno="28px 28px">
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
            <div style={{ ...tituloTarjeta, fontSize: 32, marginBottom: 0 }}>{q.titulo}</div>
            <CodigoQR url={q.url} tamano={250} en={96 + i * 8} />
            <div style={{ fontFamily: fuente.texto, fontSize: 19, color: color.textSecondary }}>{q.texto}</div>
          </div>
        </Tarjeta>
      ))}
      <Caja x={0} y={968} ancho={1920} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        {CIERRE.avisos.map((a, i) => (
          <Nota key={a} en={120 + i * 4} style={{ fontSize: 21, textAlign: "center", color: "#8a8aa0", fontFamily: fuente.texto }}>
            {a}
          </Nota>
        ))}
      </Caja>
    </AbsoluteFill>
  );
}
