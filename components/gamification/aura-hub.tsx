"use client";

import { CalendarDays, Flame, Snowflake, Sparkles, Trophy } from "lucide-react";
import { useMemo } from "react";

import { CardAlbum } from "@/components/collectibles/card-album";
import { useLocale } from "@/components/i18n/locale-provider";
import { useLiveClock } from "@/components/media/live-cards";
import { useSceneMode } from "@/components/three";
import { FocusableLink } from "@/components/tv";
import { buttonVariants, ProgressBar, Skeleton } from "@/components/ui";
import { buildAlbum } from "@/lib/collectibles";
import type { TitleSummary } from "@/lib/content/types";
import type { DemoTitle } from "@/lib/gamification/demo";
import {
  MAX_FREEZES,
  PASS_TIERS,
  passTier,
  streakStatus,
  type GamificationState,
  type StreakStatus,
} from "@/lib/gamification/engine";
import { LEVEL_TIERS, levelInfo, MAX_LEVEL } from "@/lib/gamification/levels";
import { useGamification, useGamificationPrefs } from "@/lib/gamification/store";
import { seasonOf } from "@/lib/gamification/time";
import { defineCopy } from "@/lib/i18n/copy";
import { formatNumber } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";

import { FocusableTile } from "./focusable-tile";
import { AchievementsSection } from "./hub-achievements";
import { ActivityFeed, HouseRanking, HubSettings } from "./hub-house";
import { SeasonPassSection } from "./hub-pass";
import { QuestsSection } from "./hub-quests";
import { LevelOrb } from "./level-orb";

const copy = defineCopy({
  es: {
    streak: {
      none: "Mirá algo hoy para empezar tu racha.",
      "done-today": "Hoy ya sumaste. Volvé mañana para seguir.",
      pending: "Mirá algo hoy para no cortarla.",
      frozen: "Un congelador la está cuidando: mirá algo hoy.",
      broken: "Se cortó. Mirá algo hoy y arrancá de nuevo.",
    } satisfies Record<StreakStatus, string>,
    title: "Tu Aura",
    paused:
      "Pausaste la gamificación: no se suma XP ni avanzan las misiones. Podés volver a activarla abajo de todo.",
    rank: "Rango",
    progress: "Avance del nivel",
    maxLevel: "Nivel máximo",
    progressValue: (into: string, span: string, left: string) =>
      `${into} de ${span} XP, faltan ${left}`,
    reachedMax: "Llegaste al nivel máximo. Supernova.",
    toLevel: (level: number) => `para el nivel ${level}`,
    nextTier: (tier: string, level: number) => ` · ${tier} en el nivel ${level}`,
    totals: (xp: string, achievements: number, cards: number) =>
      `${xp} XP en total · ${achievements} logros · ${cards} cartas`,
    streakDays: (days: number) => `${days} ${days === 1 ? "día" : "días"} de racha`,
    freezes: (count: number, max: number) => `Congeladores: ${count} de ${max}`,
    bestStreak: (days: number) => `Mejor racha: ${days}`,
    passLevel: (tier: number, max: number) => `Pase nivel ${tier} de ${max}`,
    daysLeft: (days: number) => (days === 1 ? "queda 1 día" : `quedan ${days} días`),
    wrapped: "Tu año en Aura",
  },
  en: {
    streak: {
      none: "Watch something today to start your streak.",
      "done-today": "You already scored today. Come back tomorrow to keep going.",
      pending: "Watch something today to keep it alive.",
      frozen: "A streak freeze is covering it: watch something today.",
      broken: "It broke. Watch something today and start again.",
    },
    title: "Your Aura",
    paused:
      "You paused gamification: no XP is earned and quests don't advance. You can turn it back on at the bottom.",
    rank: "Rank",
    progress: "Level progress",
    maxLevel: "Max level",
    progressValue: (into: string, span: string, left: string) =>
      `${into} of ${span} XP, ${left} to go`,
    reachedMax: "You reached the max level. Supernova.",
    toLevel: (level: number) => `to level ${level}`,
    nextTier: (tier: string, level: number) => ` · ${tier} at level ${level}`,
    totals: (xp: string, achievements: number, cards: number) =>
      `${xp} XP total · ${achievements} achievements · ${cards} cards`,
    streakDays: (days: number) => `${days}-day streak`,
    freezes: (count: number, max: number) => `Streak freezes: ${count} of ${max}`,
    bestStreak: (days: number) => `Best streak: ${days}`,
    passLevel: (tier: number, max: number) => `Pass level ${tier} of ${max}`,
    daysLeft: (days: number) => (days === 1 ? "1 day left" : `${days} days left`),
    wrapped: "Your year in Aura",
  },
});

/**
 * Tu Aura: nivel, racha, misiones, pase de temporada, logros, cartas, ranking de la casa y la
 * actividad reciente del perfil activo. Todo sale del motor de gamificación.
 */
export function AuraHub({
  albumTitles,
  demoTitles,
}: {
  albumTitles: readonly TitleSummary[];
  demoTitles: readonly DemoTitle[];
}) {
  const now = useLiveClock();
  const state = useGamification();
  const prefs = useGamificationPrefs();
  const mode = useSceneMode("key");
  const album = useMemo(() => buildAlbum([...albumTitles]), [albumTitles]);

  if (now === null) return <HubSkeleton />;

  const cards = album.map((card) => ({ ...card, collected: state.cards.includes(card.number) }));
  return (
    <div className="flex flex-col gap-12 px-(--page-inset) pt-6 pb-10 tv:gap-14 tv:px-0 tv:pt-0 desktop:pt-10">
      <Hero state={state} now={now} mode={mode} paused={!prefs.enabled} />
      <QuestsSection state={state} now={now} />
      <SeasonPassSection state={state} now={now} />
      <AchievementsSection state={state} />
      <CardAlbum cards={cards} initialFocus={false} />
      <div className="grid gap-10 tv:grid-cols-2 desktop:grid-cols-2">
        <HouseRanking state={state} now={now} demoTitles={demoTitles} />
        <ActivityFeed state={state} now={now} />
      </div>
      <HubSettings />
    </div>
  );
}

function Hero({
  state,
  now,
  mode,
  paused,
}: {
  state: GamificationState;
  now: number;
  mode: ReturnType<typeof useSceneMode>;
  paused: boolean;
}) {
  const info = levelInfo(state.xp);
  const nextTier = LEVEL_TIERS.find((tier) => tier.from > info.level);
  const streak = streakStatus(state, now);
  const season = seasonOf(now);
  const tier = passTier(state);
  const locale = useLocale();
  const t = copy[locale];
  const number = (value: number) => formatNumber(locale, value);
  return (
    <section aria-labelledby="hub-heading" className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-2 text-caption tracking-[0.18em] text-aura-1 uppercase">
          <Sparkles aria-hidden className="size-4" />
          Aura Levels
        </p>
        <h1 id="hub-heading" className="font-display text-display font-semibold">
          {t.title}
        </h1>
        {paused && <p className="max-w-2xl text-body text-text-secondary">{t.paused}</p>}
      </div>
      <div className="grid items-center gap-8 tv:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] desktop:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <LevelOrb
            level={info.level}
            progress={info.progress}
            tier={info.tier}
            mode={mode}
            className="w-56 shrink-0 tv:w-72"
          />
          <div className="flex w-full flex-col gap-3">
            <p className="font-display text-headline font-semibold">
              {t.rank} <span style={{ color: info.tier.colors[0] }}>{info.tier.name[locale]}</span>
            </p>
            <ProgressBar
              size="lg"
              value={info.progress * 100}
              label={t.progress}
              valueText={
                info.level >= MAX_LEVEL
                  ? t.maxLevel
                  : t.progressValue(number(info.into), number(info.span), number(info.toNext))
              }
            />
            <p className="text-body text-text-secondary">
              {info.level >= MAX_LEVEL ? (
                t.reachedMax
              ) : (
                <>
                  <span className="font-semibold text-text-primary tabular-nums">
                    {number(info.toNext)} XP
                  </span>{" "}
                  {t.toLevel(info.level + 1)}
                  {nextTier ? t.nextTier(nextTier.name[locale], nextTier.from) : ""}
                </>
              )}
            </p>
            <p className="text-caption text-white/55 tabular-nums">
              {t.totals(
                number(state.xp),
                Object.keys(state.achievements).length,
                state.cards.length,
              )}
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 tv:grid-cols-1 desktop:grid-cols-1">
          <FocusableTile
            focusKey="hub:streak"
            initialFocus
            data-focus-row
            className="flex items-center gap-4 rounded-2xl border border-white/8 bg-white/5 p-5"
          >
            <span
              aria-hidden
              className={cn(
                "grid size-14 shrink-0 place-items-center rounded-2xl",
                streak.days > 0 ? "bg-orange-500/15 text-orange-400" : "bg-white/8 text-white/55",
              )}
            >
              <Flame className="size-7" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="font-display text-title font-semibold tabular-nums">
                {t.streakDays(streak.days)}
              </p>
              <p className="text-caption text-text-secondary">{t.streak[streak.status]}</p>
              <p className="flex items-center gap-1.5 text-caption text-white/55">
                <span className="sr-only">{t.freezes(streak.freezes, MAX_FREEZES)}</span>
                {Array.from({ length: MAX_FREEZES }, (_, i) => (
                  <Snowflake
                    key={i}
                    aria-hidden
                    className={cn("size-4", i < streak.freezes ? "text-sky-400" : "text-white/15")}
                  />
                ))}
                <span aria-hidden>{t.bestStreak(state.streak.best)}</span>
              </p>
            </div>
          </FocusableTile>
          <FocusableTile
            focusKey="hub:season"
            data-focus-row
            className="flex items-center gap-4 rounded-2xl border border-white/8 bg-white/5 p-5"
          >
            <span
              aria-hidden
              className="grid size-14 shrink-0 place-items-center rounded-2xl bg-fuchsia-500/15 text-fuchsia-300"
            >
              <CalendarDays className="size-7" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="font-display text-title font-semibold">{season.name[locale]}</p>
              <p className="text-caption text-text-secondary tabular-nums">
                {t.passLevel(tier, PASS_TIERS)} · {t.daysLeft(season.daysLeft)}
              </p>
            </div>
          </FocusableTile>
          <FocusableLink
            focusKey="hub:wrapped"
            href="/aura/wrapped"
            data-focus-row
            className={cn(
              buttonVariants({ variant: "secondary" }),
              "justify-start gap-3 sm:col-span-2 tv:col-span-1 desktop:col-span-1",
            )}
          >
            <Trophy aria-hidden />
            {t.wrapped}
          </FocusableLink>
        </div>
      </div>
    </section>
  );
}

function HubSkeleton() {
  return (
    <div className="flex flex-col gap-10 px-(--page-inset) pt-6 pb-10 tv:px-0 tv:pt-0 desktop:pt-10">
      <Skeleton className="h-12 w-48" />
      <div className="flex items-center gap-8">
        <Skeleton className="size-56 rounded-full" />
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-5 w-72" />
        </div>
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
