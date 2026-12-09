"use client";

import { CalendarDays, Flame, Snowflake, Sparkles, Trophy } from "lucide-react";
import { useMemo } from "react";

import { CardAlbum } from "@/components/collectibles/card-album";
import { useLiveClock } from "@/components/media/live-cards";
import { useSceneMode } from "@/components/three";
import { FocusableLink } from "@/components/tv";
import { buttonVariants, ProgressBar, Skeleton } from "@/components/ui";
import { buildAlbum } from "@/lib/collectibles";
import type { TitleSummary } from "@/lib/content/types";
import type { DemoTitle } from "@/lib/gamification/demo";
import {
  MAX_FREEZES,
  passTier,
  streakStatus,
  type GamificationState,
  type StreakStatus,
} from "@/lib/gamification/engine";
import { LEVEL_TIERS, levelInfo, MAX_LEVEL } from "@/lib/gamification/levels";
import { useGamification, useGamificationPrefs } from "@/lib/gamification/store";
import { seasonOf } from "@/lib/gamification/time";
import { cn } from "@/lib/utils/cn";

import { FocusableTile } from "./focusable-tile";
import { AchievementsSection } from "./hub-achievements";
import { ActivityFeed, HouseRanking, HubSettings } from "./hub-house";
import { SeasonPassSection } from "./hub-pass";
import { QuestsSection } from "./hub-quests";
import { LevelOrb } from "./level-orb";

const STREAK_COPY: Record<StreakStatus, string> = {
  none: "Mirá algo hoy para empezar tu racha.",
  "done-today": "Hoy ya sumaste. Volvé mañana para seguir.",
  pending: "Mirá algo hoy para no cortarla.",
  frozen: "Un congelador la está cuidando: mirá algo hoy.",
  broken: "Se cortó. Mirá algo hoy y arrancá de nuevo.",
};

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
  return (
    <section aria-labelledby="hub-heading" className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-2 text-caption tracking-[0.18em] text-aura-1 uppercase">
          <Sparkles aria-hidden className="size-4" />
          Aura Levels
        </p>
        <h1 id="hub-heading" className="font-display text-display font-semibold">
          Tu Aura
        </h1>
        {paused && (
          <p className="max-w-2xl text-body text-text-secondary">
            Pausaste la gamificación: no se suma XP ni avanzan las misiones. Podés volver a
            activarla abajo de todo.
          </p>
        )}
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
              Rango <span style={{ color: info.tier.colors[0] }}>{info.tier.name}</span>
            </p>
            <ProgressBar
              size="lg"
              value={info.progress * 100}
              label="Avance del nivel"
              valueText={
                info.level >= MAX_LEVEL
                  ? "Nivel máximo"
                  : `${info.into} de ${info.span} XP, faltan ${info.toNext}`
              }
            />
            <p className="text-body text-text-secondary">
              {info.level >= MAX_LEVEL ? (
                "Llegaste al nivel máximo. Supernova."
              ) : (
                <>
                  <span className="font-semibold text-text-primary tabular-nums">
                    {info.toNext.toLocaleString("es-AR")} XP
                  </span>{" "}
                  para el nivel {info.level + 1}
                  {nextTier ? ` · ${nextTier.name} en el nivel ${nextTier.from}` : ""}
                </>
              )}
            </p>
            <p className="text-caption text-white/55 tabular-nums">
              {state.xp.toLocaleString("es-AR")} XP en total ·{" "}
              {Object.keys(state.achievements).length} logros · {state.cards.length} cartas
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
                {streak.days} {streak.days === 1 ? "día" : "días"} de racha
              </p>
              <p className="text-caption text-text-secondary">{STREAK_COPY[streak.status]}</p>
              <p className="flex items-center gap-1.5 text-caption text-white/55">
                <span className="sr-only">
                  Congeladores: {streak.freezes} de {MAX_FREEZES}
                </span>
                {Array.from({ length: MAX_FREEZES }, (_, i) => (
                  <Snowflake
                    key={i}
                    aria-hidden
                    className={cn("size-4", i < streak.freezes ? "text-sky-400" : "text-white/15")}
                  />
                ))}
                <span aria-hidden>Mejor racha: {state.streak.best}</span>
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
              <p className="font-display text-title font-semibold">{season.name}</p>
              <p className="text-caption text-text-secondary">
                Pase nivel <span className="tabular-nums">{tier}</span> de 50 · quedan{" "}
                {season.daysLeft} {season.daysLeft === 1 ? "día" : "días"}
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
            Tu año en Aura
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
