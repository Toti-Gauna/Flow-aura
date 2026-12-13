import type { ReactNode } from "react";

/**
 * Fichas de Gran Barrio: seis glifos propios, de trazo simple (caja 24×24), que se dibujan
 * sobre el color de cada jugador. Orden: mate, bici, perro, pelota, guitarra, paraguas.
 */
const GLYPHS: readonly ReactNode[] = [
  // Mate con bombilla.
  <g key="mate">
    <path d="M7.5 10.5h9c.4 5.2-1.3 9-4.5 9s-4.9-3.8-4.5-9z" />
    <path d="M13 10.5 16.5 4" />
    <path d="M6.5 10.5h11" />
  </g>,
  // Bici.
  <g key="bici">
    <circle cx="6.5" cy="15.5" r="3.5" />
    <circle cx="17.5" cy="15.5" r="3.5" />
    <path d="M6.5 15.5 10 9h5l2.5 6.5M10 9l3.5 6.5h-7M15 9l-.8-2.5h2.3M8.5 9h3" />
  </g>,
  // Perro.
  <g key="perro">
    <path d="M7 9.5 5 5l4.5 1.5h5L19 5l-2 4.5v4.5a5 5 0 0 1-10 0z" />
    <path d="M10 11.5v.5M14 11.5v.5M11 15h2l-1 1.2z" />
  </g>,
  // Pelota.
  <g key="pelota">
    <circle cx="12" cy="12" r="8" />
    <path d="m12 8.5 3.3 2.4-1.3 3.9h-4l-1.3-3.9zM12 8.5V4M15.3 10.9l4.2-1.4M14 14.8l2.6 3.6M10 14.8l-2.6 3.6M8.7 10.9 4.5 9.5" />
  </g>,
  // Guitarra.
  <g key="guitarra">
    <circle cx="9" cy="15" r="5" />
    <circle cx="9" cy="15" r="1.3" />
    <path d="M12.5 11.5 19 5M17.5 3.5l3 3" />
  </g>,
  // Paraguas.
  <g key="paraguas">
    <path d="M3.5 12a8.5 8.5 0 0 1 17 0z" />
    <path d="M12 12v6.5a2 2 0 0 0 4 0M12 3.5V2.5" />
  </g>,
];

/** El glifo de una ficha, para usar dentro de un `<svg viewBox="0 0 24 24">` (o de un `<g>`). */
export function TokenGlyph({ token }: { token: number }) {
  return (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {GLYPHS[token % GLYPHS.length]}
    </g>
  );
}

/** Ficha suelta (HTML): disco del color del jugador con su glifo. */
export function TokenBadge({
  token,
  color,
  className,
  label,
}: {
  token: number;
  color: string;
  className?: string;
  label?: string;
}) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`grid shrink-0 place-items-center rounded-full text-bg ring-2 ring-white/25 ${className ?? "size-10"}`}
      style={{ backgroundColor: color }}
    >
      <svg viewBox="0 0 24 24" className="size-[68%]">
        <TokenGlyph token={token} />
      </svg>
    </span>
  );
}

const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[12, 12]],
  2: [
    [7.5, 7.5],
    [16.5, 16.5],
  ],
  3: [
    [7, 7],
    [12, 12],
    [17, 17],
  ],
  4: [
    [7.5, 7.5],
    [16.5, 7.5],
    [7.5, 16.5],
    [16.5, 16.5],
  ],
  5: [
    [7, 7],
    [17, 7],
    [12, 12],
    [7, 17],
    [17, 17],
  ],
  6: [
    [7.5, 6.5],
    [16.5, 6.5],
    [7.5, 12],
    [16.5, 12],
    [7.5, 17.5],
    [16.5, 17.5],
  ],
};

/** Cara de un dado: vidrio claro con puntos oscuros, sin sombras. */
export function Die({ value, className }: { value: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label={String(value)} className={className}>
      <defs>
        <linearGradient id="gb-die" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#cfd6e6" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="22" height="22" rx="5.5" fill="url(#gb-die)" />
      <rect
        x="1.4"
        y="1.4"
        width="21.2"
        height="21.2"
        rx="5.2"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.9"
        strokeWidth="0.6"
      />
      {(PIPS[value] ?? []).map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.1" fill="#10121c" />
      ))}
    </svg>
  );
}
