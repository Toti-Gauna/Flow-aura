"use client";

import { SLICE_COUNT } from "@/lib/games/ruleta/engine";

import { SLICE_COLORS, SLICE_ICONS } from "./shared";

/**
 * La ruleta: siete gajos de luz (6 categorías + Comodín) en SVG, con un puntero arriba. Gira
 * con una transición de `transform`; sin sombras: degradados, filos claros y brillo.
 */
const STEP = 360 / SLICE_COUNT;
const R = 46;
const point = (r: number, deg: number): string => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
};
const SLICES = Array.from({ length: SLICE_COUNT }, (_, index) => {
  const a0 = index * STEP - STEP / 2;
  const a1 = a0 + STEP;
  const [x, y] = point(30, index * STEP)
    .split(" ")
    .map(Number) as [number, number];
  return {
    path: `M50 50L${point(R, a0)}A${R} ${R} 0 0 1 ${point(R, a1)}Z`,
    rim: `M${point(R, a0)}A${R} ${R} 0 0 1 ${point(R, a1)}`,
    x,
    y,
    turn: index * STEP,
  };
});

export function Wheel({
  slice,
  spins,
  spinning,
  label,
  className,
}: {
  /** Casilla donde frena (queda bajo el puntero). */
  slice: number;
  /** Giros de la partida: cada uno suma vueltas completas. */
  spins: number;
  spinning: boolean;
  label: string;
  className?: string;
}) {
  const rotation = spins * 360 * 4 - slice * STEP;
  return (
    <div className={className} role="img" aria-label={label} data-slice={slice}>
      <svg viewBox="0 0 100 100" className="size-full overflow-visible">
        <defs>
          <radialGradient id="rs-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0.78" stopColor="#7b5cff" stopOpacity="0" />
            <stop offset="0.93" stopColor="#22d3ee" stopOpacity="0.22" />
            <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="rs-shade" gradientUnits="userSpaceOnUse" cx="50" cy="50" r="46">
            <stop offset="0" stopColor="#07070b" stopOpacity="0.4" />
            <stop offset="0.6" stopColor="#07070b" stopOpacity="0.05" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0.14" />
          </radialGradient>
          <linearGradient id="rs-hub" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#aab4cc" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="50" fill="url(#rs-glow)" />
        <g
          data-testid="ruleta-rotor"
          style={{
            transform: `rotate(${rotation}deg)`,
            transformOrigin: "50px 50px",
            transition: spinning ? "transform 4s cubic-bezier(0.12, 0.75, 0.1, 1)" : "none",
          }}
          className="motion-reduce:transition-none!"
        >
          {SLICES.map((item, index) => {
            const Icon = SLICE_ICONS[index]!;
            const wild = index === SLICE_COUNT - 1;
            return (
              <g key={index}>
                <path d={item.path} fill={wild ? "#1b1d2e" : SLICE_COLORS[index]} />
                <path d={item.path} fill="url(#rs-shade)" />
                <path d={item.path} fill="none" stroke="#07070b" strokeWidth="0.7" />
                <path
                  d={item.rim}
                  fill="none"
                  stroke={wild ? "#f5f5fa" : "#ffffff"}
                  strokeOpacity={wild ? 0.9 : 0.55}
                  strokeWidth="1.1"
                />
                <g transform={`rotate(${item.turn} ${item.x} ${item.y})`}>
                  <Icon
                    x={item.x - 5.5}
                    y={item.y - 5.5}
                    width={11}
                    height={11}
                    color={wild ? "#f5f5fa" : "#07070b"}
                    strokeWidth={2.2}
                  />
                </g>
              </g>
            );
          })}
        </g>
        <circle cx="50" cy="50" r="7.5" fill="url(#rs-hub)" />
        <circle cx="50" cy="50" r="3" fill="#10121c" />
        {/* Puntero */}
        <path d="M50 9.5 45.2 0.8h9.6z" fill="#ffffff" />
        <path d="M50 7 47.4 2.3h5.2z" fill="#10121c" />
      </svg>
    </div>
  );
}
