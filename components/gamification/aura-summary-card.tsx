"use client";

import { ArrowRight, Award, Flame, Layers, Sparkles } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useLiveClock } from "@/components/media/live-cards";
import { MY_AURA_HREF } from "@/components/navigation/nav-items";
import { FocusableLink } from "@/components/tv";
import { buttonVariants } from "@/components/ui";
import { streakStatus } from "@/lib/gamification/engine";
import { levelInfo, MAX_LEVEL } from "@/lib/gamification/levels";
import { useGamification } from "@/lib/gamification/store";
import { defineCopy } from "@/lib/i18n/copy";
import { formatNumber } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";

const copy = defineCopy({
  es: {
    title: "Tu Aura",
    level: "Nivel",
    toNext: (xp: string, next: number) => `Faltan ${xp} XP para el nivel ${next}`,
    max: "Llegaste al nivel máximo",
    progress: "Avance del nivel",
    streak: (days: number) => (days === 1 ? "1 día de racha" : `${days} días de racha`),
    achievements: (count: number) => (count === 1 ? "1 logro" : `${count} logros`),
    cards: (count: number) => (count === 1 ? "1 carta" : `${count} cartas`),
    open: "Abrir Tu Aura",
    hint: "Nivel, racha, misiones, logros, pase y cartas.",
  },
  en: {
    title: "Your Aura",
    level: "Level",
    toNext: (xp: string, next: number) => `${xp} XP to go for level ${next}`,
    max: "You reached the top level",
    progress: "Level progress",
    streak: (days: number) => (days === 1 ? "1-day streak" : `${days}-day streak`),
    achievements: (count: number) => (count === 1 ? "1 achievement" : `${count} achievements`),
    cards: (count: number) => (count === 1 ? "1 card" : `${count} cards`),
    open: "Open Your Aura",
    hint: "Level, streak, quests, achievements, pass and cards.",
  },
});

const RING = 2 * Math.PI * 42;

/**
 * Resumen de Tu Aura para "Mi cuenta": anillo del nivel, lo que falta para subir, racha,
 * logros y cartas, y el acceso al hub completo. Los datos son del perfil activo y viven en el
 * navegador: hasta hidratar muestra el nivel 1 sin números de racha.
 */
export function AuraSummaryCard({ className }: { className?: string }) {
  const state = useGamification();
  const now = useLiveClock();
  const locale = useLocale();
  const t = copy[locale];
  const info = levelInfo(state.xp);
  const [from, to] = info.tier.colors;
  const days = now === null ? 0 : streakStatus(state, now).days;
  const stats = [
    { icon: Flame, text: t.streak(days) },
    { icon: Award, text: t.achievements(Object.keys(state.achievements).length) },
    { icon: Layers, text: t.cards(state.cards.length) },
  ];

  return (
    <section
      aria-labelledby="aura-summary-title"
      data-focus-row
      className={cn(
        "glass relative flex flex-col gap-6 overflow-hidden rounded-xl p-5 sm:flex-row sm:items-center sm:p-7 tv:p-9",
        className,
      )}
    >
      {/* Luz del rango: un halo de color detrás del anillo (sin sombras). */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-16 size-72 rounded-full opacity-35 blur-3xl lite:hidden"
        style={{ backgroundImage: `radial-gradient(closest-side, ${from}, transparent)` }}
      />
      <div className="relative grid size-28 shrink-0 place-items-center tv:size-36">
        <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 -rotate-90">
          <defs>
            <linearGradient id="aura-summary-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={from} />
              <stop offset="1" stopColor={to} />
            </linearGradient>
          </defs>
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="rgb(255 255 255 / 0.1)"
            strokeWidth="6"
          />
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="url(#aura-summary-ring)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={RING}
            strokeDashoffset={RING * (1 - Math.min(1, Math.max(0, info.progress)))}
            className="transition-[stroke-dashoffset] duration-(--duration-slow) ease-(--ease-standard)"
          />
        </svg>
        <p className="flex flex-col items-center leading-none">
          <span className="text-caption text-text-secondary">{t.level}</span>
          <span className="font-display text-headline font-semibold tabular-nums">
            {info.level}
          </span>
        </p>
      </div>
      <div className="relative flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 eyebrow text-aura-1">
            <Sparkles aria-hidden className="size-4" />
            {info.tier.name[locale]}
          </p>
          <h2 id="aura-summary-title" className="font-display text-title font-semibold">
            {t.title}
          </h2>
          <p className="text-body text-text-secondary">
            {info.level >= MAX_LEVEL
              ? t.max
              : t.toNext(formatNumber(locale, info.toNext), info.level + 1)}
          </p>
        </div>
        <ul className="flex flex-wrap gap-2">
          {stats.map((stat) => (
            <li
              key={stat.text}
              className="flex items-center gap-2 rounded-full bg-white/8 px-3 py-1.5 text-caption text-text-primary tabular-nums inset-ring inset-ring-white/10"
            >
              <stat.icon aria-hidden className="size-4 text-aura-1" />
              {stat.text}
            </li>
          ))}
        </ul>
      </div>
      <div className="relative flex shrink-0 flex-col gap-2 sm:items-end">
        <FocusableLink
          href={MY_AURA_HREF}
          focusKey="account:aura"
          className={cn(buttonVariants({ variant: "primary" }), "gap-2")}
        >
          {t.open}
          <ArrowRight aria-hidden />
        </FocusableLink>
        <p className="max-w-56 text-caption text-text-secondary sm:text-right">{t.hint}</p>
      </div>
    </section>
  );
}
