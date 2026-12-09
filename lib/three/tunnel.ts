import { createRandom } from "@/lib/content/mock/random";

/** Medidas del túnel de pósters de la landing (unidades de three.js). */
export const TUNNEL = {
  count: 42,
  /** Radio medio del túnel. */
  radius: 4.4,
  /** El túnel se aplasta un poco en vertical: más pósters a los costados que arriba. */
  squash: 0.7,
  length: 56,
  posterWidth: 1.45,
  /** Velocidad de avance (unidades por segundo). */
  speed: 1.15,
  cameraZ: 4,
} as const;

export interface TunnelSlot {
  x: number;
  y: number;
  z: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
}

/** Ángulo áureo: los pósters quedan repartidos sin alinearse en filas. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/**
 * Lugar de cada póster: en espiral alrededor del eje, repartidos a lo largo del túnel e
 * inclinados hacia la cámara (no hacia el eje), así se leen al pasar. Determinista.
 */
export function tunnelLayout(count: number): TunnelSlot[] {
  const random = createRandom("landing-tunnel");
  return Array.from({ length: count }, (_, index) => {
    const angle = index * GOLDEN;
    const radius = TUNNEL.radius + (random.next() - 0.5) * 1.2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius * TUNNEL.squash;
    const z = TUNNEL.cameraZ - 2 - (index / count) * TUNNEL.length;
    return {
      x,
      y,
      z,
      // Mira hacia el eje y hacia adelante: girado según su lado del túnel.
      rotationX: (y / (radius * TUNNEL.squash)) * 0.55,
      rotationY: -(x / radius) * 0.75,
      rotationZ: (random.next() - 0.5) * 0.16,
    };
  });
}
