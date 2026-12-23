import { useId, type ReactNode } from "react";

import type { TalkIconId } from "@/lib/pitch/talk";

/**
 * Íconos propios del pitch: trazo fino con el degradé del aura y un relleno suave. Cada
 * ícono arma su propio degradé (useId) para no chocar con otros SVG de la página.
 */
export function TalkIcon({ id, className }: { id: TalkIconId; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const stroke = `url(#ti-s-${uid})`;
  const fill = `url(#ti-f-${uid})`;
  const common = {
    fill: "none",
    stroke,
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className}>
      <defs>
        <linearGradient id={`ti-s-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--color-aura-1)" />
          <stop offset="55%" stopColor="var(--color-aura-2)" />
          <stop offset="100%" stopColor="var(--color-aura-3)" />
        </linearGradient>
        <linearGradient id={`ti-f-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--color-aura-1)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--color-aura-3)" stopOpacity="0.08" />
        </linearGradient>
      </defs>
      {ICONS[id]?.(common, fill)}
    </svg>
  );
}

type Trazo = Record<string, string | number>;

const ICONS: Record<TalkIconId, (s: Trazo, fill: string) => ReactNode> = {
  // Descubrimiento: una hoja de especificación con una lupa encima.
  discovery: (s, fill) => (
    <>
      <path
        d="M12 6h16l8 8v26a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"
        fill={fill}
        stroke="none"
      />
      <path {...s} d="M28 6H12a2 2 0 0 0-2 2v32a2 2 0 0 0 2 2h11" />
      <path {...s} d="M28 6l8 8h-8z" />
      <path {...s} d="M16 18h8M16 24h12M16 30h5" />
      <circle {...s} cx="33" cy="33" r="6" />
      <path {...s} d="M37.5 37.5L42 42" />
    </>
  ),
  // Equipo: cuatro nodos conectados a un centro.
  team: (s, fill) => (
    <>
      <circle cx="24" cy="24" r="7" fill={fill} stroke="none" />
      <circle {...s} cx="24" cy="24" r="6" />
      <circle {...s} cx="9" cy="10" r="4" />
      <circle {...s} cx="39" cy="10" r="4" />
      <circle {...s} cx="9" cy="38" r="4" />
      <circle {...s} cx="39" cy="38" r="4" />
      <path {...s} d="M12 13l7 6M36 13l-7 6M12 35l7-6M36 35l-7-6" />
    </>
  ),
  // Lotes: capas apiladas, cada una con su etiqueta.
  batches: (s, fill) => (
    <>
      <path d="M24 6l18 9-18 9-18-9z" fill={fill} stroke="none" />
      <path {...s} d="M24 6l18 9-18 9-18-9z" />
      <path {...s} d="M6 24l18 9 18-9" />
      <path {...s} d="M6 33l18 9 18-9" />
      <circle cx="24" cy="15" r="2" fill={s.stroke as string} />
    </>
  ),
  // QA: un escudo con tilde.
  qa: (s, fill) => (
    <>
      <path
        d="M24 5l15 6v11c0 10-6.5 17.5-15 21-8.5-3.5-15-11-15-21V11z"
        fill={fill}
        stroke="none"
      />
      <path {...s} d="M24 5l15 6v11c0 10-6.5 17.5-15 21-8.5-3.5-15-11-15-21V11z" />
      <path {...s} d="M16.5 24.5l5 5 10-11" />
    </>
  ),
  // Referencias: cuadros de película con un destello.
  references: (s, fill) => (
    <>
      <rect x="6" y="12" width="28" height="24" rx="3" fill={fill} stroke="none" />
      <rect {...s} x="6" y="12" width="28" height="24" rx="3" />
      <path {...s} d="M6 18h28M6 30h28M12 12v6M20 12v6M28 12v6M12 30v6M20 30v6M28 30v6" />
      <path {...s} d="M41 6v8M37 10h8M40 22v4M38 24h4" />
    </>
  ),
  // Dirección creativa: claqueta con un brillo.
  director: (s, fill) => (
    <>
      <rect x="6" y="20" width="32" height="20" rx="3" fill={fill} stroke="none" />
      <rect {...s} x="6" y="20" width="32" height="20" rx="3" />
      <path {...s} d="M6 20l3-10 30 0-1 10" />
      <path {...s} d="M15 10l-3 10M24 10l-3 10M33 10l-3 10" />
      <path {...s} d="M42 26l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" />
    </>
  ),
  // Librerías: corchetes de código con una curva de animación.
  code: (s, fill) => (
    <>
      <rect x="10" y="10" width="28" height="28" rx="6" fill={fill} stroke="none" />
      <path {...s} d="M15 16l-7 8 7 8M33 16l7 8-7 8" />
      <path {...s} d="M18 30c3 0 4-12 6-12s3 12 6 12" />
    </>
  ),
  // Sonido: forma de onda con una nota.
  sound: (s, fill) => (
    <>
      <circle cx="24" cy="24" r="17" fill={fill} stroke="none" />
      <path {...s} d="M8 24h3M14 17v14M19 12v24M24 18v12M29 14v20M34 19v10M39 24h2" />
    </>
  ),
};
