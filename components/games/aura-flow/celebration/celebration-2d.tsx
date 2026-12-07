"use client";

import { useEffect, useRef } from "react";

import { burstParticles, CELEBRATION_MS, particleAt } from "@/lib/games/aura-flow/celebration";
import { AURA_PALETTE } from "@/lib/games/aura-flow/palette";

/**
 * Celebración 2D (tier balanced y respaldo sin WebGL): la misma explosión de partículas que
 * la 3D, proyectada en un canvas. Se apaga sola al terminar.
 */
export default function Celebration2D({
  particles,
  seed,
  onDone,
}: {
  particles: number;
  seed: number;
  onDone?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) {
      onDone?.();
      return;
    }
    const burst = burstParticles(particles, AURA_PALETTE.length, seed);
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    const fit = () => {
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
    };
    fit();
    window.addEventListener("resize", fit);

    let frame = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      // Escena de ±10 unidades proyectada sobre la pantalla; origen arriba del centro.
      const unit = Math.min(width, height) / 18;
      const cx = width / 2;
      const cy = height * 0.42;
      const fade = Math.max(0, 1 - Math.max(0, t - 3.5) / 2.5);
      ctx.globalCompositeOperation = "lighter";
      for (const p of burst) {
        if (t < p.delay) continue;
        const [x, y, z] = particleAt(p, t);
        const depth = 1 / (1 + Math.max(-0.6, z) * 0.08);
        const radius = unit * 0.09 * p.size * depth;
        ctx.globalAlpha = fade * 0.85;
        ctx.fillStyle = AURA_PALETTE[p.color]!.hex;
        ctx.beginPath();
        ctx.arc(cx + x * unit * depth, cy - y * unit * depth, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      if (now - start < CELEBRATION_MS) frame = requestAnimationFrame(draw);
      else onDone?.();
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
    };
  }, [particles, seed, onDone]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      data-celebration="2d"
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}
