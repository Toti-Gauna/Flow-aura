import type { Ctx } from "./renderer";

/**
 * Capa de efectos: un destello corto donde termina cada trazo (feedback de "trazo
 * recibido") con partículas que se apagan. La cantidad depende del tier de capacidad y se
 * desactiva con movimiento reducido.
 */

export type FxLevel = "full" | "reduced" | "off";

const PARTICLES: Record<FxLevel, number> = { full: 14, reduced: 5, off: 0 };
const SPARK_MS = 520;

interface Spark {
  x: number;
  y: number;
  color: string;
  born: number;
  radius: number;
  particles: { angle: number; speed: number; size: number }[];
}

export class FxLayer {
  private sparks: Spark[] = [];
  private width = 0;
  private height = 0;

  constructor(
    private readonly ctx: Ctx,
    private readonly level: FxLevel,
    private readonly random: () => number = Math.random,
  ) {}

  get active(): boolean {
    return this.sparks.length > 0;
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  spark(x: number, y: number, color: string, radius: number, now: number): void {
    if (this.level === "off") return;
    const particles = Array.from({ length: PARTICLES[this.level] }, () => ({
      angle: this.random() * Math.PI * 2,
      speed: 0.4 + this.random() * 0.8,
      size: 0.6 + this.random() * 0.8,
    }));
    this.sparks.push({ x, y, color, born: now, radius, particles });
  }

  clear(): void {
    this.sparks = [];
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  /** Pinta un cuadro. Devuelve si quedan efectos vivos. */
  draw(now: number): boolean {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    this.sparks = this.sparks.filter((spark) => now - spark.born < SPARK_MS);
    for (const spark of this.sparks) {
      const t = (now - spark.born) / SPARK_MS;
      const ease = 1 - (1 - t) ** 3;
      const reach = spark.radius * (1.5 + 4 * ease);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // Anillo que se expande y se apaga.
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = spark.color;
      ctx.lineWidth = Math.max(1, spark.radius * 0.35 * (1 - t));
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, reach, 0, Math.PI * 2);
      ctx.stroke();
      // Partículas que salen del final del trazo.
      ctx.fillStyle = spark.color;
      for (const particle of spark.particles) {
        const distance = reach * particle.speed * 1.4;
        ctx.globalAlpha = (1 - t) * 0.9;
        ctx.beginPath();
        ctx.arc(
          spark.x + Math.cos(particle.angle) * distance,
          spark.y + Math.sin(particle.angle) * distance,
          spark.radius * 0.18 * particle.size * (1 - t * 0.6),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();
    }
    return this.sparks.length > 0;
  }
}
