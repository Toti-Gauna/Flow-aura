/**
 * Aura Levels: 50 niveles en 6 rangos. La curva crece con una potencia (los primeros niveles
 * salen rápido; el 50 pide unos 75 000 XP: meses de uso diario).
 */
import type { Locale } from "@/lib/i18n/locales";

export const MAX_LEVEL = 50;

export interface LevelTier {
  key: string;
  name: Readonly<Record<Locale, string>>;
  /** Primer nivel del rango. */
  from: number;
  /** Degradé del orbe y la insignia (tres colores). */
  colors: readonly [string, string, string];
}

export const LEVEL_TIERS: readonly LevelTier[] = [
  {
    key: "chispa",
    name: { es: "Chispa", en: "Spark" },
    from: 1,
    colors: ["#00ddb3", "#22d3ee", "#0e7c86"],
  },
  {
    key: "resplandor",
    name: { es: "Resplandor", en: "Glow" },
    from: 6,
    colors: ["#22d3ee", "#60a5fa", "#7b5cff"],
  },
  {
    key: "flujo",
    name: { es: "Flujo", en: "Flow" },
    from: 13,
    colors: ["#7b5cff", "#a78bfa", "#22d3ee"],
  },
  {
    key: "prisma",
    name: { es: "Prisma", en: "Prism" },
    from: 23,
    colors: ["#f472b6", "#a78bfa", "#00ddb3"],
  },
  {
    key: "aurora",
    name: { es: "Aurora", en: "Aurora" },
    from: 35,
    colors: ["#ffd76a", "#f472b6", "#7b5cff"],
  },
  {
    key: "supernova",
    name: { es: "Supernova", en: "Supernova" },
    from: 50,
    colors: ["#fff3c4", "#ffd76a", "#f59e0b"],
  },
];

/** XP total para llegar a un nivel (el 1 arranca en 0). Redondeado a decenas. */
export function xpForLevel(level: number): number {
  const target = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
  if (target <= 1) return 0;
  return Math.round((100 * (target - 1) ** 1.7) / 10) * 10;
}

export function tierFor(level: number): LevelTier {
  let found = LEVEL_TIERS[0] as LevelTier;
  for (const tier of LEVEL_TIERS) if (level >= tier.from) found = tier;
  return found;
}

export interface LevelInfo {
  level: number;
  tier: LevelTier;
  /** XP dentro del nivel actual. */
  into: number;
  /** XP que pide el nivel actual completo (0 en el máximo). */
  span: number;
  /** 0 a 1 (1 en el nivel máximo). */
  progress: number;
  /** XP que faltan para el siguiente (0 en el máximo). */
  toNext: number;
}

export function levelInfo(totalXp: number): LevelInfo {
  const xp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  const start = xpForLevel(level);
  if (level >= MAX_LEVEL) {
    return { level, tier: tierFor(level), into: xp - start, span: 0, progress: 1, toNext: 0 };
  }
  const span = xpForLevel(level + 1) - start;
  const into = xp - start;
  return { level, tier: tierFor(level), into, span, progress: into / span, toNext: span - into };
}
