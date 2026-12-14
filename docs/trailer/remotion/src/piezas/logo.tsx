/**
 * El wordmark "flow aura" que se escribe solo: cada trazo se dibuja en orden de escritura,
 * el play salta dentro del anillo y después pasa un barrido de luz recortado a las letras
 * (como el `animated` del logo de la app). Sin sombras ni glow.
 */
import { interpolate, useCurrentFrame } from "remotion";

import { AURA, AURA_LOGO, ease, type Aura } from "../tema";

interface LogoProps {
  /** Cuadro en que empieza a escribirse. */
  en?: number;
  /** Ancho en px (alto proporcional). */
  ancho?: number;
  aura?: Aura;
  /** Cuadro del barrido de luz (si no se da, 40 cuadros después de `en`). */
  barrido?: number;
  /** Si es falso, aparece ya escrito. */
  escribir?: boolean;
}

export function Logo({ en = 0, ancho = 900, aura = AURA, barrido, escribir = true }: LogoProps) {
  const f = useCurrentFrame();
  const L = AURA_LOGO;
  const id = "logo-trailer";
  const trazo = (inicio: number, dur = 12) =>
    escribir
      ? interpolate(f, [en + inicio, en + inicio + dur], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: ease.standard,
        })
      : 1;
  const play = escribir
    ? interpolate(f, [en + 24, en + 34], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.spring })
    : 1;
  const fb = barrido ?? en + 40;
  const xBarrido = interpolate(f, [fb, fb + 22], [-260, 960], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease.standard });
  const hayBarrido = f >= fb && f <= fb + 22;

  const forma = (tinta: { flow: string; aura: string }, conAnimacion: boolean) => (
    <>
      <g fill="none" stroke={tinta.flow} strokeWidth={L.flow.stroke} strokeLinecap="round" strokeLinejoin="round">
        {L.flow.strokes.map((d, i) => {
          const t = conAnimacion ? trazo(i * 2, 12) : 1;
          return <path key={d} d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - t} opacity={t > 0.001 ? 1 : 0} />;
        })}
      </g>
      <g fill="none" stroke={tinta.aura} strokeLinecap="round" strokeLinejoin="round">
        {(() => {
          const t = conAnimacion ? trazo(6, 14) : 1;
          return (
            <circle
              cx={L.ring.cx}
              cy={L.ring.cy}
              r={L.ring.r}
              strokeWidth={L.ring.stroke}
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - t}
              opacity={t > 0.001 ? 1 : 0}
              transform={`rotate(-90 ${L.ring.cx} ${L.ring.cy})`}
            />
          );
        })()}
        {L.strokes.map((d, i) => {
          const t = conAnimacion ? trazo(10 + i * 2, 12) : 1;
          return (
            <path
              key={d}
              d={d}
              strokeWidth={L.stroke}
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - t}
              opacity={t > 0.001 ? 1 : 0}
            />
          );
        })}
      </g>
      <path
        d={L.play}
        fill={tinta.aura}
        stroke={tinta.aura}
        strokeWidth={5}
        strokeLinejoin="round"
        transform={conAnimacion ? `translate(399 85) scale(${play}) translate(-399 -85)` : undefined}
      />
    </>
  );

  return (
    <svg viewBox={L.viewBox} width={ancho} height={(ancho * L.height) / L.width} style={{ overflow: "visible", display: "block" }}>
      <defs>
        <linearGradient id={`${id}-aura`} gradientUnits="userSpaceOnUse" x1={355} y1={60} x2={692} y2={110}>
          <stop offset="0%" stopColor={aura[0]} />
          <stop offset="52%" stopColor={aura[1]} />
          <stop offset="100%" stopColor={aura[2]} />
        </linearGradient>
        <linearGradient id={`${id}-barrido`} gradientUnits="userSpaceOnUse" x1={xBarrido - 120} y1={0} x2={xBarrido + 120} y2={40}>
          <stop offset="0%" stopColor="white" stopOpacity="0" />
          <stop offset="50%" stopColor="white" stopOpacity="0.95" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      {forma({ flow: "#f5f5fa", aura: `url(#${id}-aura)` }, true)}
      {hayBarrido && forma({ flow: `url(#${id}-barrido)`, aura: `url(#${id}-barrido)` }, false)}
    </svg>
  );
}
