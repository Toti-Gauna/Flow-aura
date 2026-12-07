/**
 * Tokens de motion. Espejo de las variables CSS de app/globals.css
 * (--duration-*, --ease-*); tests/unit/tokens-sync.test.ts valida que coincidan.
 */

/** Duraciones en milisegundos. */
export const duration = {
  instant: 80,
  fast: 160,
  base: 260,
  slow: 420,
  cinematic: 900,
  /** Fade único que reemplaza todo movimiento con prefers-reduced-motion. */
  reduced: 120,
} as const;

/** Duraciones en segundos (formato que usa `motion`). */
export const durationSec = {
  instant: duration.instant / 1000,
  fast: duration.fast / 1000,
  base: duration.base / 1000,
  slow: duration.slow / 1000,
  cinematic: duration.cinematic / 1000,
  reduced: duration.reduced / 1000,
} as const;

/** Curvas cubic-bezier como tupla [x1, y1, x2, y2]. */
export const easing = {
  standard: [0.2, 0, 0, 1],
  emphasized: [0.05, 0.7, 0.1, 1],
  exit: [0.3, 0, 1, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

/** Springs (stiffness/damping). `bouncy` solo para gamificación. */
export const spring = {
  snappy: { type: "spring", stiffness: 520, damping: 38 },
  smooth: { type: "spring", stiffness: 260, damping: 30 },
  bouncy: { type: "spring", stiffness: 400, damping: 18 },
} as const;

/** Separación entre elementos de una coreografía (stagger), en segundos. */
export const stagger = {
  min: 0.04,
  max: 0.06,
} as const;

/** Entrada estándar: desplazamiento corto + blur que se enfoca. */
export const enter = {
  offset: 8,
  blur: 6,
} as const;

export type DurationToken = keyof typeof duration;
export type EasingToken = keyof typeof easing;
export type SpringToken = keyof typeof spring;
