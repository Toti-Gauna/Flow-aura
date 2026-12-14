/**
 * Fondo de la marca: lienzo casi negro con la malla de luz del aura (tres halos que derivan
 * despacio), grano de película y viñeta. Solo degradés: sin blur de sombra ni glow.
 */
import { AbsoluteFill, interpolateColors, random, useCurrentFrame } from "remotion";

import { AURA, type Aura } from "../tema";

/** `#rrggbb` (o `rgb()/rgba()`) → `rgba(r, g, b, a)`. */
export function alfa(colorBase: string, a: number): string {
  const h = toHex(colorBase).replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/(.)/g, "$1$1") : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Mezcla de auras en el tiempo: `[[cuadro, aura], ...]` → el aura de este cuadro. */
export function auraEn(frame: number, pasos: readonly (readonly [number, Aura])[]): Aura {
  if (pasos.length === 1) return pasos[0]![1];
  const cuadros = pasos.map(([f]) => f);
  const canal = (i: 0 | 1 | 2) =>
    interpolateColors(
      frame,
      cuadros,
      pasos.map(([, a]) => a[i]),
    );
  return [canal(0), canal(1), canal(2)];
}

export function AuraFondo({ aura = AURA, fuerza = 1 }: { aura?: Aura; fuerza?: number }) {
  const f = useCurrentFrame();
  const t = f / 30;
  const p = (base: number, amp: number, vel: number, fase: number) =>
    base + amp * Math.sin(t * vel + fase);
  const halos = [
    `radial-gradient(42% 55% at ${p(18, 6, 0.35, 0)}% ${p(30, 8, 0.27, 1)}%, ${alfa(toHex(aura[0]), 0.34 * fuerza)}, transparent 70%)`,
    `radial-gradient(46% 52% at ${p(82, 7, 0.3, 2)}% ${p(26, 6, 0.33, 3)}%, ${alfa(toHex(aura[2]), 0.3 * fuerza)}, transparent 72%)`,
    `radial-gradient(50% 50% at ${p(55, 9, 0.22, 4)}% ${p(92, 5, 0.3, 5)}%, ${alfa(toHex(aura[1]), 0.24 * fuerza)}, transparent 70%)`,
  ];
  return (
    <AbsoluteFill style={{ backgroundColor: "#07070b" }}>
      <AbsoluteFill style={{ background: halos.join(", ") }} />
      <Grano />
      <AbsoluteFill
        style={{
          background: "radial-gradient(120% 90% at 50% 45%, transparent 55%, rgba(3,3,6,0.75) 100%)",
        }}
      />
    </AbsoluteFill>
  );
}

/** Acepta `#hex` o `rgba()/rgb()` (lo que devuelve interpolateColors) y da `#hex`. */
function toHex(c: string): string {
  if (c.startsWith("#")) return c;
  const m = c.match(/[\d.]+/g);
  if (!m) return "#000000";
  return `#${m
    .slice(0, 3)
    .map((v) => Math.round(Number(v)).toString(16).padStart(2, "0"))
    .join("")}`;
}

const RUIDO = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='320' height='320'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.9 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`,
)}")`;

/** Grano de película: una textura de ruido que salta de lugar en cada cuadro. */
export function Grano({ opacidad = 0.05 }: { opacidad?: number }) {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        backgroundImage: RUIDO,
        backgroundPosition: `${Math.round(random(`x${f}`) * 320)}px ${Math.round(random(`y${f}`) * 320)}px`,
        opacity: opacidad,
        mixBlendMode: "screen",
      }}
    />
  );
}
