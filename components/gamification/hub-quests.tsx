"use client";

import { Check, Target } from "lucide-react";

import { ProgressBar } from "@/components/ui";
import type { QuestDef } from "@/lib/gamification/catalog";
import {
  activeQuests,
  questValue,
  type GamificationState,
  type Period,
} from "@/lib/gamification/engine";
import { addDays, dayKey, dayStart, seasonOf, weekKey } from "@/lib/gamification/time";
import { cn } from "@/lib/utils/cn";

import { FocusableTile } from "./focusable-tile";
import { renewsIn } from "./visuals";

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
  const columns: Column[] = [
    {
      key: "daily",
      title: "Hoy",
      quests: quests.daily,
      period: state.day,
      current: state.day.key === today,
      renews: `Se renuevan ${renewsIn(tomorrow - now)}`,
    },
    {
      key: "weekly",
      title: "Esta semana",
      quests: quests.weekly,
      period: state.week,
      current: state.week.key === weekKey(now),
      renews: `Se renuevan ${renewsIn(nextMonday - now)}`,
    },
    {
      key: "seasonal",
      title: "Temporada",
      quests: quests.seasonal,
      period: state.season,
      current: state.season.key === season.key,
      renews: `Termina ${renewsIn(dayStart(addDays(season.end, 1)) - now)}`,
    },
  ];
  return (
    <section aria-labelledby="quests-heading" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="flex items-center gap-2 text-caption tracking-[0.18em] text-aura-1 uppercase">
          <Target aria-hidden className="size-4" />
          Misiones
        </p>
        <h2 id="quests-heading" className="font-display text-title">
          Sumá XP mirando y jugando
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
                return (
                  <li key={quest.key}>
                    <FocusableTile
                      focusKey={`hub:quest:${quest.key}`}
                      className={cn(
                        "flex flex-col gap-2.5 rounded-2xl border p-4",
                        done ? "border-aura-1/40 bg-aura-1/10" : "border-white/8 bg-white/5",
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <p className="font-semibold text-text-primary">{quest.name}</p>
                          <p className="text-caption text-text-secondary">{quest.description}</p>
                        </div>
                        <span
                          className={cn(
                            "flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-caption font-semibold tabular-nums",
                            done ? "bg-aura-1 text-black" : "bg-white/10 text-text-primary",
                          )}
                        >
                          {done && <Check aria-hidden className="size-3.5" />}+{quest.xp} XP
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <ProgressBar
                          className="flex-1"
                          value={(shown / quest.goal) * 100}
                          label={quest.name}
                          valueText={done ? "Cumplida" : `${shown} de ${quest.goal}`}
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
