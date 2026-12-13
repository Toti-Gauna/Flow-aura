"use client";

import { Award, Lock } from "lucide-react";
import { useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { ProgressBar } from "@/components/ui";
import { ACHIEVEMENTS, achievementText, type AchievementDef } from "@/lib/gamification/catalog";
import { metricValue, type GamificationState } from "@/lib/gamification/engine";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { FocusableTile } from "./focusable-tile";
import { ACHIEVEMENT_ICONS, RARITY_STYLE } from "./visuals";

type Filter = "todos" | "conseguidos" | "pendientes";

const FILTERS: readonly Filter[] = ["todos", "conseguidos", "pendientes"];

const copy = defineCopy({
  es: {
    filters: { todos: "Todos", conseguidos: "Conseguidos", pendientes: "Por conseguir" },
    eyebrow: "Logros",
    count: (unlocked: number, total: number) => `${unlocked} de ${total}`,
    filter: "Filtrar logros",
    secret: "Secreto",
    secretHint: "Un logro secreto. Se revela cuando lo conseguís.",
    complete: "Completaste toda la familia.",
    progress: (name: string) => `Avance de ${name}`,
    value: (value: number, goal: number) => `${value} de ${goal}`,
    levels: (done: number, total: number) => `${done} de ${total} niveles`,
  },
  en: {
    filters: { todos: "All", conseguidos: "Unlocked", pendientes: "Locked" },
    eyebrow: "Achievements",
    count: (unlocked: number, total: number) => `${unlocked} of ${total}`,
    filter: "Filter achievements",
    secret: "Secret",
    secretHint: "A secret achievement. It's revealed when you unlock it.",
    complete: "You completed the whole set.",
    progress: (name: string) => `Progress toward ${name}`,
    value: (value: number, goal: number) => `${value} of ${goal}`,
    levels: (done: number, total: number) => `${done} of ${total} levels`,
  },
});

/** Logros agrupados por familia (cinco niveles cada una). */
function families(): AchievementDef[][] {
  const groups = new Map<string, AchievementDef[]>();
  for (const achievement of ACHIEVEMENTS) {
    const family = achievement.key.replace(/-\d+$/, "");
    groups.set(family, [...(groups.get(family) ?? []), achievement]);
  }
  return [...groups.values()];
}

const FAMILIES = families();

/**
 * Logros: una tarjeta por familia con sus cinco niveles. Muestra el último conseguido y el
 * avance hacia el siguiente; los secretos se ven como "???" hasta desbloquear el primero.
 */
export function AchievementsSection({ state }: { state: GamificationState }) {
  const [filter, setFilter] = useState<Filter>("todos");
  const t = copy[useLocale()];
  const unlocked = Object.keys(state.achievements).length;
  const shown = FAMILIES.filter((family) => {
    const done = family.filter((item) => state.achievements[item.key] !== undefined).length;
    if (filter === "conseguidos") return done > 0;
    if (filter === "pendientes") return done < family.length;
    return true;
  });
  return (
    <section aria-labelledby="achievements-heading" className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 desktop:flex-row desktop:items-end desktop:justify-between">
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 eyebrow text-aura-1">
            <Award aria-hidden className="size-4" />
            {t.eyebrow}
          </p>
          <h2 id="achievements-heading" className="font-display text-title tabular-nums">
            {t.count(unlocked, ACHIEVEMENTS.length)}
          </h2>
        </div>
        <div role="group" aria-label={t.filter} className="flex gap-2" data-focus-row>
          {FILTERS.map((item) => (
            <FocusableButton
              key={item}
              focusKey={`hub:achievements:${item}`}
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
              className={cn(
                "glass-flat min-h-9 rounded-full px-4 text-caption font-semibold transition-[color,background-color,box-shadow]",
                filter === item
                  ? "bg-aura-1/24 text-text-primary shadow-glow-sm inset-ring inset-ring-aura-1/70"
                  : "text-text-secondary hover:bg-white/12 hover:text-text-primary",
                "data-[focused=true]:shadow-glow-md",
              )}
            >
              {t.filters[item]}
            </FocusableButton>
          ))}
        </div>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2 tv:grid-cols-4 desktop:grid-cols-3" data-focus-row>
        {shown.map((family) => (
          <li key={family[0]?.key}>
            <FamilyCard family={family} state={state} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function FamilyCard({ family, state }: { family: AchievementDef[]; state: GamificationState }) {
  const first = family[0] as AchievementDef;
  const done = family.filter((item) => state.achievements[item.key] !== undefined);
  const last = done[done.length - 1];
  const next = family.find((item) => state.achievements[item.key] === undefined);
  const hidden = first.secret && done.length === 0;
  const Icon = hidden ? Lock : (ACHIEVEMENT_ICONS[first.icon] ?? Award);
  const color = last ? RARITY_STYLE[last.rarity].color : "#5d6473";
  const value = metricValue(state, first.metric);
  const locale = useLocale();
  const t = copy[locale];
  const text = (item: AchievementDef) => achievementText(item, locale);
  const nextText = next && text(next);
  return (
    <FocusableTile
      focusKey={`hub:achievement:${first.key}`}
      className="glass-flat flex h-full flex-col gap-3 rounded-lg p-4"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-md"
          style={{ backgroundColor: `${color}22`, color }}
        >
          <Icon className="size-6" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-caption tracking-wide text-text-secondary uppercase">
            {hidden ? t.secret : text(first).category}
          </p>
          <p className="truncate font-semibold text-text-primary">
            {hidden ? "???" : text(last ?? next ?? first).name}
          </p>
          <p className="text-caption text-text-secondary">
            {hidden ? t.secretHint : nextText ? nextText.description : t.complete}
          </p>
        </div>
      </div>
      {!hidden && next && nextText && (
        <ProgressBar
          size="md"
          value={(Math.min(value, next.threshold) / next.threshold) * 100}
          label={t.progress(nextText.name)}
          valueText={t.value(Math.min(value, next.threshold), next.threshold)}
        />
      )}
      <div
        role="img"
        className="mt-auto flex items-center gap-1.5"
        aria-label={t.levels(done.length, family.length)}
      >
        {family.map((item) => {
          const got = state.achievements[item.key] !== undefined;
          return (
            <span
              key={item.key}
              aria-hidden
              className={cn("h-1.5 flex-1 rounded-full", !got && "bg-white/10")}
              style={got ? { backgroundColor: RARITY_STYLE[item.rarity].color } : undefined}
            />
          );
        })}
      </div>
    </FocusableTile>
  );
}
