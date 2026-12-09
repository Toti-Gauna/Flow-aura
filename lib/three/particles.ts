import { createRandom } from "@/lib/content/mock/random";

/**
 * Partículas de la intro 3D: cada una sale de una cáscara esférica alrededor del logo y
 * termina en un punto del dibujo del logo. Todo en unidades del logo (su viewBox), con el
 * centro en el origen y la y hacia arriba.
 */
export interface ParticleField {
  /** Punto de llegada sobre el logo (x, y, z por partícula). */
  targets: Float32Array;
  /** Punto de partida en la cáscara (x, y, z por partícula). */
  starts: Float32Array;
  /** 0–1 por partícula: demora, brillo y dispersión propios. */
  seeds: Float32Array;
}

export interface LogoMask {
  /** RGBA, como lo devuelve `getImageData`. */
  data: ArrayLike<number>;
  width: number;
  height: number;
  /** Píxeles por unidad del logo. */
  scale: number;
}

/**
 * Elige `count` puntos dentro del dibujo (alfa > 50 %) y arma sus partidas en una cáscara
 * de radio `radius`. Determinista: la intro se ve igual en cada carga.
 */
export function particleField(mask: LogoMask, count: number, radius: number): ParticleField {
  const inside: number[] = [];
  for (let i = 0; i < mask.width * mask.height; i++) {
    if ((mask.data[i * 4 + 3] ?? 0) > 128) inside.push(i);
  }
  const targets = new Float32Array(count * 3);
  const starts = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  if (inside.length === 0) return { targets, starts, seeds };

  const random = createRandom("intro-particulas");
  const halfWidth = mask.width / mask.scale / 2;
  const halfHeight = mask.height / mask.scale / 2;
  for (let p = 0; p < count; p++) {
    const pixel = inside[Math.floor(random.next() * inside.length)] ?? 0;
    const x = ((pixel % mask.width) + random.next()) / mask.scale;
    const y = (Math.floor(pixel / mask.width) + random.next()) / mask.scale;
    targets[p * 3] = x - halfWidth;
    targets[p * 3 + 1] = halfHeight - y;
    targets[p * 3 + 2] = (random.next() - 0.5) * 6;

    // Dirección uniforme en la esfera, con el radio un poco desparejo.
    const u = random.next() * 2 - 1;
    const theta = random.next() * Math.PI * 2;
    const ring = Math.sqrt(1 - u * u);
    const r = radius * (0.75 + random.next() * 0.5);
    starts[p * 3] = Math.cos(theta) * ring * r;
    starts[p * 3 + 1] = u * r * 0.7;
    starts[p * 3 + 2] = Math.sin(theta) * ring * r;
    seeds[p] = random.next();
  }
  return { targets, starts, seeds };
}
