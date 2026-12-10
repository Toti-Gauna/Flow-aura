"use client";

import { useId } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { ProfileOrb } from "@/components/profiles/profile-orb";
import type { SceneMode } from "@/components/three";
import type { LevelTier } from "@/lib/gamification/levels";
import { pick } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

const RADIUS = 47;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Orbe del nivel: la esfera del aura (3D donde hay WebGL, 2D si no) con los colores del rango,
 * un anillo con el avance del nivel y el número al frente.
 */
export function LevelOrb({
  level,
  progress,
  tier,
  mode,
  className,
}: {
  level: number;
  /** 0 a 1. */
  progress: number;
  tier: LevelTier;
  mode: SceneMode;
  className?: string;
}) {
  const gradient = useId();
  const locale = useLocale();
  const dash = CIRCUMFERENCE * Math.min(1, Math.max(0, progress));
  return (
    <div className={cn("relative aspect-square", className)}>
      <ProfileOrb palette={tier.colors} mode={mode} active className="absolute inset-[14%]" />
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        className="absolute inset-0 size-full [transform:rotate(-90deg)]"
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={tier.colors[0]} />
            <stop offset="0.5" stopColor={tier.colors[1]} />
            <stop offset="1" stopColor={tier.colors[2]} />
          </linearGradient>
        </defs>
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          stroke="rgb(255 255 255 / 0.1)"
          strokeWidth="2.5"
        />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          stroke={`url(#${gradient})`}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${CIRCUMFERENCE}`}
          className="transition-[stroke-dasharray] duration-700 ease-(--ease-emphasized)"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center [text-shadow:0_2px_18px_rgb(0_0_0/0.55)]">
        <span className="text-caption font-semibold tracking-[0.3em] text-white/85 uppercase">
          {pick(locale, { es: "Nivel", en: "Level" })}
        </span>
        <span className="font-display text-[clamp(3rem,9vw,5.5rem)] leading-none font-bold text-white tabular-nums tv:text-[6.5rem]">
          {level}
        </span>
      </div>
    </div>
  );
}
