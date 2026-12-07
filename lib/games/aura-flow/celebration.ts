import type { Capability } from "@/lib/device";

import type { GameResult } from "./protocol";
import { nextRandom, type Seed } from "./random";

/**
 * Celebración de fin de partida según el tier (tabla del punto 11 del prompt): 3D con
 * React Three Fiber en ultra y high, una versión 2D en balanced y nada en lite. Con
 * movimiento reducido no hay partículas (las estrellas aparecen con un fundido).
 */

export type CelebrationKind = "3d" | "2d" | "none";

export interface CelebrationPlan {
  kind: CelebrationKind;
  particles: number;
}

const PARTICLES: Record<Capability, number> = { ultra: 3000, high: 1000, balanced: 300, lite: 0 };
const KIND: Record<Capability, CelebrationKind> = {
  ultra: "3d",
  high: "3d",
  balanced: "2d",
  lite: "none",
};
/** Partículas de la versión 2D cuando no hay WebGL en un tier alto. */
const FALLBACK_2D_PARTICLES = PARTICLES.balanced;

export function celebrationFor(
  capability: Capability,
  reducedMotion: boolean,
  webgl: boolean,
): CelebrationPlan {
  if (reducedMotion) return { kind: "none", particles: 0 };
  const kind = KIND[capability];
  if (kind === "3d" && !webgl) return { kind: "2d", particles: FALLBACK_2D_PARTICLES };
  return { kind, particles: PARTICLES[capability] };
}

/** ¿Hay algo que festejar? Al menos una estrella, o en maratón al menos una ronda resuelta. */
export function deservesCelebration(result: GameResult | null): boolean {
  if (!result) return false;
  return result.stars === null ? result.solvedCount > 0 : result.stars > 0;
}

export interface BurstParticle {
  /** Dirección (vector unitario aproximado) y velocidad inicial. */
  vx: number;
  vy: number;
  vz: number;
  /** Índice en la paleta del aura. */
  color: number;
  size: number;
  /** Retraso de salida en segundos (la explosión no es un solo cuadro). */
  delay: number;
  spin: number;
}

/** Partículas deterministas para una semilla: la misma celebración en tests y capturas. */
export function burstParticles(count: number, paletteSize: number, seed: Seed): BurstParticle[] {
  const particles: BurstParticle[] = [];
  let state = seed >>> 0;
  const random = () => {
    const [value, next] = nextRandom(state);
    state = next;
    return value;
  };
  for (let i = 0; i < count; i++) {
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    const speed = 4 + random() * 7;
    particles.push({
      vx: Math.sin(phi) * Math.cos(theta) * speed,
      vy: Math.abs(Math.cos(phi)) * speed * 0.9 + 3,
      vz: Math.sin(phi) * Math.sin(theta) * speed * 0.6,
      color: Math.floor(random() * paletteSize),
      size: 0.6 + random() * 0.8,
      delay: random() * 0.35,
      spin: (random() - 0.5) * 8,
    });
  }
  return particles;
}

/** Duración de la celebración: después se desmonta y libera la GPU. */
export const CELEBRATION_MS = 6500;
/** Gravedad y arrastre de las partículas (unidades de escena por segundo). */
export const GRAVITY = 6;
export const DRAG = 0.9;

/** Posición de una partícula en el instante `t` (segundos desde la explosión). */
export function particleAt(p: BurstParticle, t: number): [x: number, y: number, z: number] {
  const local = Math.max(0, t - p.delay);
  // Arrastre exponencial: x(t) = v · (1 − e^(−k·t)) / k.
  const travel = (1 - Math.exp(-DRAG * local)) / DRAG;
  return [p.vx * travel, p.vy * travel - 0.5 * GRAVITY * local * local * 0.35, p.vz * travel];
}
