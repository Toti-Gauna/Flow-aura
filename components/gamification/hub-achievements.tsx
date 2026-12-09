"use client";

import { Award, Lock } from "lucide-react";
import { useState } from "react";

import { FocusableButton } from "@/components/tv";
import { ProgressBar } from "@/components/ui";
import { ACHIEVEMENTS, type AchievementDef } from "@/lib/gamification/catalog";
import { metricValue, type GamificationState } from "@/lib/gamification/engine";
import { cn } from "@/lib/utils/cn";

import { FocusableTile } from "./focusable-tile";
import { ACHIEVEMENT_ICONS, RARITY_STYLE } from "./visuals";

type Filter = "todos" | "conseguidos" | "pendientes";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "todos", label: "Todos" },
  { key: "conseguidos", label: "Conseguidos" },
  { key: "pendientes", label: "Por conseguir" },
];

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
          <p className="flex items-center gap-2 text-caption tracking-[0.18em] text-aura-1 uppercase">
            <Award aria-hidden className="size-4" />
            Logros
          </p>
          <h2 id="achievements-heading" className="font-display text-title">
            <span className="tabular-nums">{unlocked}</span> de {ACHIEVEMENTS.length}
          </h2>
        </div>
        <div role="group" aria-label="Filtrar logros" className="flex gap-2" data-focus-row>
          {FILTERS.map((item) => (
            <FocusableButton
              key={item.key}
              focusKey={`hub:achievements:${item.key}`}
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-caption font-semibold transition-colors",
                filter === item.key
                  ? "border-transparent bg-text-primary text-black"
                  : "border-white/12 bg-white/5 text-text-secondary hover:text-text-primary",
                "data-[focused=true]:shadow-glow-md",
              )}
            >
              {item.label}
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
  return (
    <FocusableTile
      focusKey={`hub:achievement:${first.key}`}
      className="flex h-full flex-col gap-3 rounded-2xl border border-white/8 bg-white/5 p-4"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-xl"
          style={{ backgroundColor: `${color}22`, color }}
        >
          <Icon className="size-6" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-caption tracking-wide text-text-secondary uppercase">
            {hidden ? "Secreto" : first.category}
          </p>
          <p className="truncate font-semibold text-text-primary">
            {hidden ? "???" : (last?.name ?? next?.name ?? first.name)}
          </p>
          <p className="text-caption text-text-secondary">
            {hidden
              ? "Un logro secreto. Se revela cuando lo conseguís."
              : next
                ? next.description
                : "Completaste toda la familia."}
          </p>
        </div>
      </div>
      {!hidden && next && (
        <ProgressBar
          size="md"
          value={(Math.min(value, next.threshold) / next.threshold) * 100}
          label={`Avance de ${next.name}`}
          valueText={`${Math.min(value, next.threshold)} de ${next.threshold}`}
        />
      )}
      <div
        role="img"
        className="mt-auto flex items-center gap-1.5"
        aria-label={`${done.length} de ${family.length} niveles`}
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
