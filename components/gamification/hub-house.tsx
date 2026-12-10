"use client";

import {
  Award,
  CircleCheck,
  Crown,
  Gift,
  History,
  Layers,
  Settings2,
  Snowflake,
  Sparkles,
  Flame,
  type LucideIcon,
} from "lucide-react";
import { useMemo } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { paletteColors } from "@/lib/accounts";
import { useAccount } from "@/lib/accounts/store";
import {
  ACHIEVEMENTS,
  achievementText,
  QUESTS,
  questText,
  rewardLabel,
  SEASON_PASS_REWARDS,
} from "@/lib/gamification/catalog";
import { demoState, type DemoTitle } from "@/lib/gamification/demo";
import {
  WEEK_COMPLETE,
  type GamificationState,
  type LogEntry,
  type LogKind,
} from "@/lib/gamification/engine";
import { levelInfo } from "@/lib/gamification/levels";
import {
  setGamificationPrefs,
  storedStateOf,
  useGamificationPrefs,
} from "@/lib/gamification/store";
import { dayKey, dayStart } from "@/lib/gamification/time";
import { defineCopy } from "@/lib/i18n/copy";
import { formatNumber, relativeFormat } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";
import { demoProfileName, PROFILES, useActiveProfile } from "@/lib/profiles";
import { scopeOf, type ProfileRef } from "@/lib/profiles/scope";
import { cn } from "@/lib/utils/cn";

import { FocusableTile } from "./focusable-tile";

const copy = defineCopy({
  es: {
    houseEyebrow: "Ranking de la casa",
    houseTitle: "¿Quién tiene más aura?",
    you: " (vos)",
    level: (level: number, tier: string) => `Nivel ${level} · ${tier}`,
    activityEyebrow: "Actividad",
    activityTitle: "Lo último",
    activityEmpty:
      "Todavía nada por acá. Mirá algo o jugá una ronda de Aura Flow y empezá a sumar.",
    settings: "Ajustes de tu Aura",
    enabled: "Sumar XP y logros",
    enabledHint: "Apagalo para pausar niveles, misiones y racha en este perfil.",
    toasts: "Avisos",
    toastsHint: "Un aviso al subir de nivel, cumplir una misión o ganar una carta.",
    log: {
      level: (level: string) => `Nivel ${level}`,
      card: (card: string) => `Carta #${card} para el álbum`,
      streak: (days: string) => `Racha de ${days} días`,
      freezeEarned: "Ganaste un congelador de racha",
      freezesUsed: (count: number) =>
        count === 1 ? "Un congelador salvó tu racha" : `${count} congeladores salvaron tu racha`,
      week: "Semana completa",
      pass: (tier: number, reward: string) => `Pase ${tier}: ${reward}`,
    },
  },
  en: {
    houseEyebrow: "House ranking",
    houseTitle: "Who has the most aura?",
    you: " (you)",
    level: (level: number, tier: string) => `Level ${level} · ${tier}`,
    activityEyebrow: "Activity",
    activityTitle: "Latest",
    activityEmpty:
      "Nothing here yet. Watch something or play a round of Aura Flow to start scoring.",
    settings: "Your Aura settings",
    enabled: "Earn XP and achievements",
    enabledHint: "Turn it off to pause levels, quests and streaks on this profile.",
    toasts: "Notifications",
    toastsHint: "A notice when you level up, complete a quest or get a card.",
    log: {
      level: (level: string) => `Level ${level}`,
      card: (card: string) => `Card #${card} for the album`,
      streak: (days: string) => `${days}-day streak`,
      freezeEarned: "You earned a streak freeze",
      freezesUsed: (count: number) =>
        count === 1
          ? "A streak freeze saved your streak"
          : `${count} streak freezes saved your streak`,
      week: "Week complete",
      pass: (tier: number, reward: string) => `Pass ${tier}: ${reward}`,
    },
  },
});

/** El texto de una línea de la actividad, en el idioma de la pantalla. */
export function logText(entry: LogEntry, locale: Locale): string {
  const t = copy[locale].log;
  switch (entry.kind) {
    case "level":
      return t.level(entry.ref);
    case "card":
      return t.card(entry.ref);
    case "streak":
      return t.streak(entry.ref);
    case "freeze":
      return entry.ref.startsWith("used:")
        ? t.freezesUsed(Number(entry.ref.slice(5)) || 1)
        : t.freezeEarned;
    case "achievement": {
      const achievement = ACHIEVEMENTS.find((item) => item.key === entry.ref);
      return achievement ? achievementText(achievement, locale).name : entry.ref;
    }
    case "quest": {
      if (entry.ref === WEEK_COMPLETE) return t.week;
      const quest = QUESTS.find((item) => item.key === entry.ref);
      return quest ? questText(quest, locale).name : entry.ref;
    }
    case "pass": {
      const [tier, lane] = entry.ref.split(":");
      const reward = SEASON_PASS_REWARDS.find(
        (item) => item.tier === Number(tier) && item.premium === (lane === "premium"),
      );
      return reward ? t.pass(reward.tier, rewardLabel(reward, locale)) : entry.ref;
    }
  }
}

interface Rival {
  key: string;
  name: string;
  palette: readonly [string, string, string];
  xp: number;
  you: boolean;
}

/**
 * Ranking de la casa: los perfiles de la cuenta (o los del dispositivo) por XP. El perfil activo
 * usa su estado en vivo; los demás, lo guardado en este dispositivo o lo que sabe la cuenta.
 */
export function HouseRanking({
  state,
  now,
  demoTitles,
}: {
  state: GamificationState;
  now: number;
  demoTitles: readonly DemoTitle[];
}) {
  const { snapshot } = useAccount();
  const active = useActiveProfile();
  const locale = useLocale();
  const t = copy[locale];
  // Los perfiles demo que nunca se usaron en este dispositivo muestran su historial demo
  // (se calcula una vez: es lo mismo que verían al entrar).
  const others = useMemo(() => {
    const day = dayStart(dayKey(now));
    const entries: {
      key: string;
      ref: ProfileRef;
      name: string;
      palette: readonly [string, string, string];
      fallbackXp: number | null;
    }[] = snapshot
      ? snapshot.profiles.map((profile) => ({
          key: profile.id,
          ref: { kind: "account", accountId: snapshot.account.id, id: profile.id },
          name: profile.name,
          palette: paletteColors(profile.palette),
          fallbackXp: profile.xp ?? 0,
        }))
      : PROFILES.map((profile) => ({
          key: profile.id,
          ref: { kind: "demo", id: profile.id },
          name: demoProfileName(profile, locale),
          palette: profile.palette,
          fallbackXp: null,
        }));
    return entries.map((entry) => {
      const scope = scopeOf(entry.ref);
      const stored = storedStateOf(scope, day);
      const xp =
        stored?.xp ?? entry.fallbackXp ?? demoState(scope ?? "principal", day, demoTitles).xp;
      return { ...entry, xp };
    });
  }, [snapshot, demoTitles, now, locale]);

  const activeKey =
    active?.ref.kind === "account" || active?.ref.kind === "demo" ? active.ref.id : "principal";
  const rivals: Rival[] = others
    .map((entry) => ({
      key: entry.key,
      name: entry.name,
      palette: entry.palette,
      xp: entry.key === activeKey ? state.xp : entry.xp,
      you: entry.key === activeKey,
    }))
    .sort((a, b) => b.xp - a.xp);

  return (
    <section aria-labelledby="house-heading" className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <p className="flex items-center gap-2 text-caption tracking-[0.18em] text-aura-1 uppercase">
          <Crown aria-hidden className="size-4" />
          {t.houseEyebrow}
        </p>
        <h2 id="house-heading" className="font-display text-title">
          {t.houseTitle}
        </h2>
      </header>
      <ol className="flex flex-col gap-2" data-focus-row>
        {rivals.map((rival, index) => {
          const info = levelInfo(rival.xp);
          return (
            <li key={rival.key}>
              <FocusableTile
                focusKey={`hub:house:${rival.key}`}
                className={cn(
                  "flex items-center gap-4 rounded-2xl border p-3",
                  rival.you ? "border-aura-1/40 bg-aura-1/10" : "border-white/8 bg-white/5",
                )}
              >
                <span className="w-6 text-center font-display text-title font-semibold text-text-secondary tabular-nums">
                  {index + 1}
                </span>
                <span
                  aria-hidden
                  className="size-10 shrink-0 rounded-full shadow-[inset_-4px_-6px_12px_rgb(0_0_0/0.4)]"
                  style={{
                    backgroundImage: `radial-gradient(circle at 32% 28%, rgb(255 255 255 / 0.8), ${rival.palette[0]} 20%, ${rival.palette[1]} 55%, ${rival.palette[2]} 85%)`,
                  }}
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold text-text-primary">
                    {rival.name}
                    {rival.you && <span className="text-text-secondary">{t.you}</span>}
                  </span>
                  <span className="text-caption text-text-secondary">
                    {t.level(info.level, info.tier.name[locale])}
                  </span>
                </span>
                <span className="text-body font-semibold text-text-primary tabular-nums">
                  {formatNumber(locale, rival.xp)} XP
                </span>
              </FocusableTile>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const LOG_ICON: Record<LogKind, LucideIcon> = {
  level: Sparkles,
  achievement: Award,
  quest: CircleCheck,
  card: Layers,
  streak: Flame,
  freeze: Snowflake,
  pass: Gift,
};

function ago(at: number, now: number, locale: Locale): string {
  const relative = relativeFormat(locale);
  const minutes = Math.round((at - now) / 60_000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}

/** Lo último que pasó: niveles, logros, misiones, cartas, racha y pase. */
export function ActivityFeed({ state, now }: { state: GamificationState; now: number }) {
  const entries = state.log.slice(0, 8);
  const locale = useLocale();
  const t = copy[locale];
  return (
    <section aria-labelledby="activity-heading" className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <p className="flex items-center gap-2 text-caption tracking-[0.18em] text-aura-1 uppercase">
          <History aria-hidden className="size-4" />
          {t.activityEyebrow}
        </p>
        <h2 id="activity-heading" className="font-display text-title">
          {t.activityTitle}
        </h2>
      </header>
      {entries.length === 0 ? (
        <p className="text-body text-text-secondary">{t.activityEmpty}</p>
      ) : (
        <ol className="flex flex-col gap-2" data-focus-row>
          {entries.map((entry, index) => {
            const Icon = LOG_ICON[entry.kind] ?? Sparkles;
            return (
              <li key={`${entry.at}-${index}`}>
                <FocusableTile
                  focusKey={`hub:log:${index}`}
                  className="flex items-center gap-3 rounded-xl bg-white/4 px-3 py-2.5"
                >
                  <Icon aria-hidden className="size-4 shrink-0 text-aura-1" />
                  <span className="min-w-0 flex-1 truncate text-body text-text-primary">
                    {logText(entry, locale)}
                  </span>
                  {entry.xp > 0 && (
                    <span className="text-caption font-semibold text-text-primary tabular-nums">
                      +{entry.xp} XP
                    </span>
                  )}
                  <span className="text-caption text-text-secondary">
                    {ago(entry.at, now, locale)}
                  </span>
                </FocusableTile>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** Ajustes del perfil: pausar la gamificación y los avisos. */
export function HubSettings() {
  const prefs = useGamificationPrefs();
  const t = copy[useLocale()];
  return (
    <section aria-labelledby="hub-settings-heading" className="flex flex-col gap-4">
      <h2
        id="hub-settings-heading"
        className="flex items-center gap-2 font-display text-body font-semibold text-text-secondary"
      >
        <Settings2 aria-hidden className="size-4" />
        {t.settings}
      </h2>
      <div className="flex flex-col gap-3 sm:flex-row" data-focus-row>
        <Toggle
          focusKey="hub:settings:enabled"
          label={t.enabled}
          description={t.enabledHint}
          checked={prefs.enabled}
          onChange={(enabled) => setGamificationPrefs({ enabled })}
        />
        <Toggle
          focusKey="hub:settings:toasts"
          label={t.toasts}
          description={t.toastsHint}
          checked={prefs.toasts}
          disabled={!prefs.enabled}
          onChange={(toasts) => setGamificationPrefs({ toasts })}
        />
      </div>
    </section>
  );
}

function Toggle({
  focusKey,
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: {
  focusKey: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <FocusableButton
      focusKey={focusKey}
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex flex-1 items-center gap-4 rounded-2xl border border-white/8 bg-white/5 p-4 text-left transition-colors hover:bg-white/8 disabled:opacity-50 data-[focused=true]:shadow-glow-md data-[focused=true]:ring-2 data-[focused=true]:ring-aura-1"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold text-text-primary">{label}</span>
        <span className="text-caption text-text-secondary">{description}</span>
      </span>
      <span
        aria-hidden
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors",
          checked ? "bg-aura-1" : "bg-white/14",
        )}
      >
        <span
          className={cn(
            "block size-6 rounded-full bg-text-primary shadow-sm transition-transform",
            checked && "[transform:translateX(1.25rem)]",
          )}
        />
      </span>
    </FocusableButton>
  );
}
