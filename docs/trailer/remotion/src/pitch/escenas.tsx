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
import { AGENTES, APERTURA, CIERRE, DIFERENCIAL, FUNCIONES, IDEA, NUMEROS, PROMPTS, RECIBIMIENTO, STACK, VALOR } from "./datos";

/* ---------- Piezas comunes ---------- */

/** Todo se apaga en los últimos cuadros de la escena, para que el corte no sea seco. */
function Salida({ children, cuadros = 10 }: { children: ReactNode; cuadros?: number }) {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = avance(f, durationInFrames - cuadros, durationInFrames, ease.exit);
  return <AbsoluteFill style={{ opacity: 1 - t, filter: t > 0.01 ? `blur(${t * 8}px)` : undefined }}>{children}</AbsoluteFill>;
}

function Encabezado({ seccion, titulo, resaltar = [], en = 0, aura = AURA }: { seccion: string; titulo: string; resaltar?: string[]; en?: number; aura?: Aura }) {
  return (
    <>
      <Caja x={120} y={84}>
        <Rotulo en={en} aura={aura}>
          {seccion}
        </Rotulo>
      </Caja>
      <Caja x={120} y={128} ancho={1680}>
        <Palabras texto={titulo} en={en + 4} tamano={70} alinear="left" resaltar={resaltar} aura={aura} />
      </Caja>
    </>
  );
}

/** Tarjeta de vidrio con borde de luz (como las superficies de la app, sin sombras). */
function Tarjeta({ children, en = 0, aura = AURA, style, punteada = false }: { children: ReactNode; en?: number; aura?: Aura; style?: CSSProperties; punteada?: boolean }) {
  const f = useCurrentFrame();
  const t = avance(f, en, en + 16, ease.emphasized);
  return (
    <div
      style={{
        position: "absolute",
        padding: 1.5,
        borderRadius: 24,
        background: punteada ? "transparent" : `linear-gradient(140deg, rgba(255,255,255,0.32), ${alfa(aura[1], 0.35)} 45%, ${alfa(aura[2], 0.5)})`,
        border: punteada ? `2px dashed ${alfa(color.warning, 0.7)}` : undefined,
        opacity: Math.min(1, t * 1.5),
        transform: `translateY(${(1 - t) * 50}px) scale(${0.94 + 0.06 * t})`,
        filter: t < 0.99 ? `blur(${(1 - t) * 10}px)` : undefined,
        ...style,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          boxSizing: "border-box",
          borderRadius: 22,
          padding: "30px 34px",
          background: "linear-gradient(180deg, rgba(30,30,48,0.88), rgba(12,12,20,0.92))",
        }}
      >
        {children}
      </div>
    </div>
  );
}

const textoTarjeta: CSSProperties = { fontFamily: fuente.texto, fontSize: 28, lineHeight: 1.35, color: color.textSecondary };
const tituloTarjeta: CSSProperties = { fontFamily: fuente.display, fontSize: 38, fontWeight: 700, lineHeight: 1.1, color: color.textPrimary, marginBottom: 14 };

/* ---------- 1. Apertura ---------- */

export function Apertura() {
  const f = useCurrentFrame();
  const sube = interpolate(f, [62, 84], [0, -80], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.standard });
  return (
    <Salida>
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
      <Destello en={34} fuerza={0.3} />
    </Salida>
  );
}

/* ---------- 2. La idea ---------- */

export function Idea() {
  return (
    <Salida>
      <Caja x={160} y={410} ancho={1600}>
        <Palabras texto={IDEA.primera} en={6} sale={86} tamano={100} />
      </Caja>
      <Caja x={160} y={330} ancho={1600}>
        <Palabras texto={IDEA.segunda} en={98} tamano={92} resaltar={["centro", "casa"]} />
      </Caja>
      <Caja x={0} y={600} ancho={1920} style={{ display: "flex", justifyContent: "center", gap: 22 }}>
        {IDEA.chips.map((c, i) => (
          <Chip key={c} en={124 + i * 7} tamano={32}>
            {c}
          </Chip>
        ))}
      </Caja>
    </Salida>
  );
}

/* ---------- 3. Qué hay (una función por escena) ---------- */

export function Funcion({ i }: { i: number }) {
  const f = useCurrentFrame();
  const fn = FUNCIONES[i]!;
  const e = entrada(f, 2, 18);
  const deriva = interpolate(f, [0, 120], [-3, 3]);
  const clip = <Clip toma={fn.toma} desde={fn.desde} velocidad={fn.velocidad} />;
  return (
    <Salida cuadros={8}>
      <Caja x={120} y={300}>
        <Rotulo en={2}>{`Qué hay · ${i + 1} de ${FUNCIONES.length}`}</Rotulo>
      </Caja>
      <Caja x={120} y={352} ancho={680}>
        <Palabras texto={fn.titulo} en={6} tamano={74} alinear="left" resaltar={fn.resaltar} />
      </Caja>
      <Caja x={120} y={560} ancho={620}>
        <Nota en={22} style={{ fontSize: 33, lineHeight: 1.4, color: color.textSecondary, fontFamily: fuente.texto }}>
          {fn.texto}
        </Nota>
      </Caja>
      {fn.vertical ? (
        <Celular x={1300} y={540 + e.dy} alto={860} escala={e.escala} rotY={deriva - 8} rotX={e.rotX} blur={e.blur} opacidad={e.opacidad} halo={1.2}>
          {clip}
        </Celular>
      ) : (
        <Tele x={1290} y={520 + e.dy} ancho={1040} escala={e.escala} rotY={deriva - 6} rotX={e.rotX + 2} blur={e.blur} opacidad={e.opacidad} halo={1.2}>
          {clip}
        </Tele>
      )}
    </Salida>
  );
}

/* ---------- 4. Agentes de IA ---------- */

export function Agentes() {
  const f = useCurrentFrame();
  const cx = 960;
  const cy = 630;
  const nodos = AGENTES.nodos.map((n, i) => {
    const ang = (-150 + i * 60) * (Math.PI / 180);
    return { ...n, x: cx + Math.cos(ang) * 640, y: cy + Math.sin(ang) * 262, en: 40 + i * 14 };
  });
  return (
    <Salida>
      <Encabezado seccion="Cómo se hizo" titulo={AGENTES.titulo} resaltar={["agentes", "IA"]} />
      <Caja x={120} y={222} ancho={1680}>
        <Nota en={16} style={{ fontSize: 30, color: color.textSecondary, fontFamily: fuente.texto }}>
          {AGENTES.bajada}
        </Nota>
      </Caja>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="linea" x1="0" x2="1">
            <stop offset="0%" stopColor={AURA[0]} />
            <stop offset="100%" stopColor={AURA[2]} />
          </linearGradient>
        </defs>
        {nodos.map((n) => {
          const t = avance(f, n.en - 10, n.en + 8, ease.standard);
          const largo = Math.hypot(n.x - cx, n.y - cy);
          return (
            <line
              key={n.nombre}
              x1={cx}
              y1={cy}
              x2={n.x}
              y2={n.y}
              stroke="url(#linea)"
              strokeWidth={3}
              strokeOpacity={0.7}
              strokeDasharray={largo}
              strokeDashoffset={largo * (1 - t)}
            />
          );
        })}
        {nodos.map((n) => {
          // Un pulso de luz viaja por cada línea, del centro al nodo.
          const p = ((f - n.en) % 60) / 60;
          if (f < n.en + 8) return null;
          return <circle key={`p${n.nombre}`} cx={cx + (n.x - cx) * p} cy={cy + (n.y - cy) * p} r={6} fill={AURA[1]} opacity={0.9 * (1 - p)} />;
        })}
      </svg>
      <Tarjeta en={20} style={{ left: cx - 250, top: cy - 85, width: 500, height: 170 }}>
        <div style={{ ...tituloTarjeta, fontSize: 46, ...degradeTexto() }}>{AGENTES.centro.nombre}</div>
        <div style={{ ...textoTarjeta, fontSize: 25 }}>{AGENTES.centro.rol}</div>
      </Tarjeta>
      {nodos.map((n) => (
        <Tarjeta key={n.nombre} en={n.en} style={{ left: n.x - 215, top: n.y - 78, width: 430, height: 156 }}>
          <div style={{ ...tituloTarjeta, fontSize: 31, marginBottom: 8 }}>{n.nombre}</div>
          <div style={{ ...textoTarjeta, fontSize: 23 }}>{n.rol}</div>
        </Tarjeta>
      ))}
    </Salida>
  );
}

/* ---------- 5. Stack ---------- */

export function Stack() {
  return (
    <Salida>
      <Encabezado seccion="Tecnología" titulo={STACK.titulo} resaltar={["stack"]} />
      {STACK.grupos.map((g, i) => {
        const col = i % 3;
        const fila = Math.floor(i / 3);
        const en = 14 + i * 10;
        return (
          <Tarjeta key={g.nombre} en={en} style={{ left: 120 + col * 570, top: 290 + fila * 300, width: 540, height: 270 }}>
            <Rotulo en={en + 4} style={{ fontSize: 20, marginBottom: 22 }}>
              {g.nombre}
            </Rotulo>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {g.items.map((it, k) => (
                <Chip key={it} en={en + 10 + k * 5} tamano={25}>
                  {it}
                </Chip>
              ))}
            </div>
          </Tarjeta>
        );
      })}
      <Caja x={0} y={922} ancho={1920}>
        <Nota en={90} style={{ fontSize: 28, textAlign: "center", color: color.textSecondary, fontFamily: fuente.texto }}>
          {STACK.pie}
        </Nota>
      </Caja>
    </Salida>
  );
}

/* ---------- 6. Prompts ---------- */

export function PromptEscena({ i }: { i: number }) {
  const f = useCurrentFrame();
  const p = PROMPTS[i]!;
  const t = avance(f, 0, 16, ease.emphasized);
  // Se escribe en los primeros ~3 s y queda para leer el resto.
  const letras = Math.floor(interpolate(f, [14, 96], [0, p.texto.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const cursor = Math.floor(f / 8) % 2 === 0;
  const tamano = p.texto.length > 240 ? 40 : 46;
  return (
    <Salida cuadros={8}>
      <Encabezado seccion={`Prompts del proyecto · ${i + 1} de ${PROMPTS.length}`} titulo="Lo que le pedimos a la IA" resaltar={["IA"]} en={i === 0 ? 0 : -30} />
      <div
        style={{
          position: "absolute",
          left: 210,
          top: 300,
          width: 1500,
          minHeight: 400,
          padding: 1.5,
          borderRadius: 26,
          background: `linear-gradient(140deg, rgba(255,255,255,0.35), ${alfa(AURA[1], 0.4)} 45%, ${alfa(AURA[2], 0.55)})`,
          opacity: Math.min(1, t * 1.5),
          transform: `translateY(${(1 - t) * 60}px)`,
        }}
      >
        <div style={{ borderRadius: 24, minHeight: 400, background: "linear-gradient(180deg, rgba(24,24,38,0.95), rgba(10,10,16,0.96))", overflow: "hidden" }}>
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
      <Caja x={0} y={880} ancho={1920} style={{ display: "flex", justifyContent: "center", gap: 14 }}>
        {PROMPTS.map((_, k) => (
          <span key={k} style={{ width: k === i ? 46 : 14, height: 14, borderRadius: 14, background: k === i ? `linear-gradient(90deg, ${AURA[0]}, ${AURA[2]})` : "rgba(255,255,255,0.22)" }} />
        ))}
      </Caja>
    </Salida>
  );
}

/* ---------- 7. Números ---------- */

export function Numeros() {
  const f = useCurrentFrame();
  return (
    <Salida>
      <Encabezado seccion="El proyecto" titulo={NUMEROS.titulo} resaltar={["números"]} />
      {NUMEROS.items.map((n, i) => {
        const col = i % 3;
        const fila = Math.floor(i / 3);
        const en = 16 + i * 8;
        const t = avance(f, en, en + 40, ease.standard);
        const aparece = avance(f, en, en + 14, ease.emphasized);
        return (
          <div
            key={n.unidad}
            style={{
              position: "absolute",
              left: 120 + col * 570,
              top: 300 + fila * 300,
              width: 540,
              opacity: aparece,
              transform: `translateY(${(1 - aparece) * 40}px)`,
            }}
          >
            <div style={{ fontFamily: fuente.display, fontSize: 150, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.04em", ...degradeTexto() }}>
              {`${n.antes}${Math.round(n.valor * t)}${n.despues}`}
            </div>
            <div style={{ marginTop: 10, fontFamily: fuente.texto, fontSize: 32, fontWeight: 500, color: color.textSecondary }}>{n.unidad}</div>
          </div>
        );
      })}
    </Salida>
  );
}

/* ---------- 8. Valor ---------- */

export function Valor() {
  return (
    <Salida>
      <Encabezado seccion="Por qué importa" titulo={VALOR.titulo} resaltar={["valor"]} />
      {VALOR.tarjetas.map((c, i) => (
        <Tarjeta key={c.titulo} en={16 + i * 12} style={{ left: 120 + (i % 2) * 850, top: 300 + Math.floor(i / 2) * 310, width: 820, height: 280 }}>
          <div style={{ ...tituloTarjeta, fontSize: 44 }}>{c.titulo}</div>
          <div style={{ ...textoTarjeta, fontSize: 31 }}>{c.texto}</div>
        </Tarjeta>
      ))}
    </Salida>
  );
}

/* ---------- 9. Diferencial ---------- */

export function Diferencial() {
  const f = useCurrentFrame();
  return (
    <Salida>
      <Encabezado seccion="Lo que nos distingue" titulo={DIFERENCIAL.titulo} resaltar={["diferencial"]} />
      {DIFERENCIAL.lineas.map((l, i) => {
        const en = 18 + i * 26;
        const t = avance(f, en, en + 14, ease.spring);
        return (
          <div key={l.texto} style={{ position: "absolute", left: 120, top: 320 + i * 150, width: 1680, display: "flex", alignItems: "center", gap: 34 }}>
            <div
              style={{
                flex: "none",
                width: 74,
                height: 74,
                borderRadius: 74,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: fuente.display,
                fontSize: 34,
                fontWeight: 800,
                color: color.bg,
                background: `linear-gradient(135deg, ${AURA[0]}, ${AURA[2]})`,
                transform: `scale(${t})`,
              }}
            >
              {i + 1}
            </div>
            <Palabras texto={l.texto} en={en + 2} tamano={52} peso={600} alinear="left" resaltar={l.resaltar} escalon={1} />
          </div>
        );
      })}
    </Salida>
  );
}

/* ---------- 10. Recibimiento ---------- */

export function Recibimiento() {
  const marcar = RECIBIMIENTO.completar;
  return (
    <Salida>
      <Encabezado seccion="Primeras devoluciones" titulo={RECIBIMIENTO.titulo} resaltar={["recibieron"]} />
      {RECIBIMIENTO.citas.map((c, i) => (
        <Tarjeta key={i} en={16 + i * 12} punteada={marcar} style={{ left: 120 + i * 570, top: 300, width: 540, height: 340 }}>
          <div style={{ fontFamily: fuente.display, fontSize: 96, lineHeight: 0.6, height: 50, ...degradeTexto() }}>“</div>
          <div style={{ fontFamily: fuente.display, fontSize: 38, fontWeight: 600, lineHeight: 1.25, color: color.textPrimary, minHeight: 150 }}>{c.texto}</div>
          <div style={{ ...textoTarjeta, fontSize: 26, marginTop: 18 }}>{`— ${c.autor}`}</div>
        </Tarjeta>
      ))}
      {RECIBIMIENTO.datos.map((d, i) => (
        <Tarjeta key={d.texto} en={56 + i * 10} punteada={marcar} style={{ left: 120 + i * 850, top: 690, width: 820, height: 170 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
            <span style={{ fontFamily: fuente.display, fontSize: 92, fontWeight: 800, lineHeight: 1, ...degradeTexto() }}>{d.valor}</span>
            <span style={{ ...textoTarjeta, fontSize: 34 }}>{d.texto}</span>
          </div>
        </Tarjeta>
      ))}
      {marcar ? (
        <Caja x={0} y={920} ancho={1920} style={{ display: "flex", justifyContent: "center" }}>
          <Chip en={70} tamano={24} aura={[color.warning, color.warning, color.warning]}>
            Textos de ejemplo: completar con comentarios y datos reales antes de presentar
          </Chip>
        </Caja>
      ) : null}
    </Salida>
  );
}

/* ---------- 11. Cierre ---------- */

export function CierrePitch() {
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 34, transform: "translateY(-70px)" }}>
          <Logo en={4} ancho={720} />
          <Palabras texto={CIERRE.remate} en={44} tamano={110} resaltar={["Gracias"]} />
          <Palabras texto={CIERRE.bajada} en={58} tamano={46} peso={500} colorTexto={color.textSecondary} escalon={1} />
          <Chip en={78} tamano={28}>
            {CIERRE.enlace}
          </Chip>
        </div>
      </AbsoluteFill>
      <Caja x={0} y={968} ancho={1920} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        {CIERRE.avisos.map((a, i) => (
          <Nota key={a} en={96 + i * 4} style={{ fontSize: 21, textAlign: "center", color: "#8a8aa0", fontFamily: fuente.texto }}>
            {a}
          </Nota>
        ))}
      </Caja>
    </AbsoluteFill>
  );
}
