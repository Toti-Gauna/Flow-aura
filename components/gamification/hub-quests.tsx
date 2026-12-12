"use client";

import { Check, Target } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { ProgressBar } from "@/components/ui";
import { questText, type QuestDef } from "@/lib/gamification/catalog";
import {
  activeQuests,
  questValue,
  type GamificationState,
  type Period,
} from "@/lib/gamification/engine";
import { addDays, dayKey, dayStart, seasonOf, weekKey } from "@/lib/gamification/time";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { FocusableTile } from "./focusable-tile";
import { renewsIn } from "./visuals";

const copy = defineCopy({
  es: {
    today: "Hoy",
    week: "Esta semana",
    season: "Temporada",
    renews: (when: string) => `Se renuevan ${when}`,
    ends: (when: string) => `Termina ${when}`,
    eyebrow: "Misiones",
    title: "Sumá XP mirando y jugando",
    done: "Cumplida",
    progress: (value: number, goal: number) => `${value} de ${goal}`,
  },
  en: {
    today: "Today",
    week: "This week",
    season: "Season",
    renews: (when: string) => `Renew ${when}`,
    ends: (when: string) => `Ends ${when}`,
    eyebrow: "Quests",
    title: "Earn XP by watching and playing",
    done: "Complete",
    progress: (value: number, goal: number) => `${value} of ${goal}`,
  },
});

interface Column {
  key: "daily" | "weekly" | "seasonal";
  title: string;
  quests: QuestDef[];
  period: Period;
  /** Período del motor vigente (si no, todavía no hubo eventos en este período). */
  current: boolean;
  renews: string;
}

/** Misiones del día, la semana y la temporada, con su avance. */
export function QuestsSection({ state, now }: { state: GamificationState; now: number }) {
  const quests = activeQuests(state, now);
  const today = dayKey(now);
  const tomorrow = dayStart(addDays(today, 1));
  const weekday = (new Date(now).getDay() + 6) % 7;
  const nextMonday = dayStart(addDays(today, 7 - weekday));
  const season = seasonOf(now);
  const locale = useLocale();
  const t = copy[locale];
  const columns: Column[] = [
    {
      key: "daily",
      title: t.today,
      quests: quests.daily,
      period: state.day,
      current: state.day.key === today,
      renews: t.renews(renewsIn(tomorrow - now, locale)),
    },
    {
      key: "weekly",
      title: t.week,
      quests: quests.weekly,
      period: state.week,
      current: state.week.key === weekKey(now),
      renews: t.renews(renewsIn(nextMonday - now, locale)),
    },
    {
      key: "seasonal",
      title: t.season,
      quests: quests.seasonal,
      period: state.season,
      current: state.season.key === season.key,
      renews: t.ends(renewsIn(dayStart(addDays(season.end, 1)) - now, locale)),
    },
  ];
  return (
    <section aria-labelledby="quests-heading" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="flex items-center gap-2 eyebrow text-aura-1">
          <Target aria-hidden className="size-4" />
          {t.eyebrow}
        </p>
        <h2 id="quests-heading" className="font-display text-title">
          {t.title}
        </h2>
      </header>
      <div className="grid gap-6 tv:grid-cols-3 desktop:grid-cols-3">
        {columns.map((column) => (
          <div key={column.key} className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-body font-semibold">{column.title}</h3>
              <p className="text-caption text-white/55">{column.renews}</p>
            </div>
            <ul className="flex flex-col gap-3" data-focus-row>
              {column.quests.map((quest) => {
                const value = column.current ? questValue(column.period, quest.metric) : 0;
                const done = column.current && column.period.done.includes(quest.key);
                const shown = Math.min(value, quest.goal);
                const text = questText(quest, locale);
                return (
                  <li key={quest.key}>
                    <FocusableTile
                      focusKey={`hub:quest:${quest.key}`}
                      className={cn(
                        "glass-flat flex flex-col gap-2.5 rounded-lg p-4",
                        done && "bg-aura-1/12 inset-ring inset-ring-aura-1/45",
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <p className="font-semibold text-text-primary">{text.name}</p>
                          <p className="text-caption text-text-secondary">{text.description}</p>
                        </div>
                        <span
                          className={cn(
                            "flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-caption font-semibold tabular-nums",
                            done
                              ? "bg-aura-1 text-black"
                              : "bg-white/10 text-text-primary inset-ring inset-ring-white/10",
                          )}
                        >
                          {done && <Check aria-hidden className="size-3.5" />}+{quest.xp} XP
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <ProgressBar
                          className="flex-1"
                          value={(shown / quest.goal) * 100}
                          label={text.name}
                          valueText={done ? t.done : t.progress(shown, quest.goal)}
                        />
                        <span className="text-caption text-text-secondary tabular-nums">
                          {shown}/{quest.goal}
                        </span>
                      </div>
                    </FocusableTile>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
