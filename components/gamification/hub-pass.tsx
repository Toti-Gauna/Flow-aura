"use client";

import {
  Check,
  Frame,
  Gift,
  Layers,
  Lock,
  Mountain,
  Palette,
  PawPrint,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import { ProgressBar } from "@/components/ui";
import { SEASON_PASS_REWARDS, type SeasonPassRewardDef } from "@/lib/gamification/catalog";
import {
  PASS_TIERS,
  PASS_XP_PER_TIER,
  passTier,
  PREMIUM_LEVEL,
  type GamificationState,
} from "@/lib/gamification/engine";
import { seasonOf } from "@/lib/gamification/time";
import { cn } from "@/lib/utils/cn";

import { FocusableTile } from "./focusable-tile";

const KIND_ICON: Record<SeasonPassRewardDef["kind"], LucideIcon> = {
  avatar: PawPrint,
  marco: Frame,
  tinta: Palette,
  fondo: Mountain,
  carta: Layers,
  xp: Sparkles,
};

const TIERS = Array.from({ length: PASS_TIERS }, (_, i) => i + 1);

/**
 * Pase de temporada: 50 niveles con XP de la temporada. El carril gratis da XP cada 5; el
 * carril Aura+ (cosméticos y cartas) se habilita en el nivel 10 de Aura.
 */
export function SeasonPassSection({ state, now }: { state: GamificationState; now: number }) {
  const season = seasonOf(now);
  const current = state.season.key === season.key;
  const seasonXp = current ? (state.season.metrics.xp ?? 0) : 0;
  const tier = current ? passTier(state) : 0;
  const premium = state.level >= PREMIUM_LEVEL;
  const into = seasonXp - tier * PASS_XP_PER_TIER;
  const claimed = (reward: SeasonPassRewardDef) =>
    current && (reward.premium ? state.pass.premium : state.pass.free).includes(reward.tier);

  return (
    <section aria-labelledby="pass-heading" className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 desktop:flex-row desktop:items-end desktop:justify-between">
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 text-caption tracking-[0.18em] text-aura-1 uppercase">
            <Gift aria-hidden className="size-4" />
            Pase de temporada
          </p>
          <h2 id="pass-heading" className="font-display text-title">
            {season.name}
          </h2>
          <p className="text-caption text-text-secondary">
            {premium
              ? "Aura+ está habilitado: las recompensas se suman solas."
              : `El carril Aura+ se habilita en el nivel ${PREMIUM_LEVEL} de Aura.`}
          </p>
        </div>
        <div className="flex w-full max-w-sm flex-col gap-2">
          <p className="text-body text-text-secondary">
            Nivel del pase{" "}
            <span className="font-semibold text-text-primary tabular-nums">{tier}</span> de{" "}
            {PASS_TIERS}
          </p>
          <ProgressBar
            value={tier >= PASS_TIERS ? 100 : (into / PASS_XP_PER_TIER) * 100}
            label="Avance del pase"
            valueText={
              tier >= PASS_TIERS
                ? "Pase completo"
                : `${into} de ${PASS_XP_PER_TIER} XP para el nivel ${tier + 1}`
            }
          />
        </div>
      </header>
      <ul
        aria-label="Carriles del pase"
        className="-mt-2 flex gap-4 text-caption text-text-secondary"
      >
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-full bg-aura-1" />
          Gratis (arriba)
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-full bg-fuchsia-400" />
          Aura+ (abajo)
        </li>
      </ul>
      <div
        data-rail-scroller
        data-focus-row
        className="-mx-(--page-inset) [scrollbar-width:none] overflow-x-auto px-(--page-inset) pb-2 tv:mx-0 tv:overflow-x-hidden tv:px-0"
      >
        <ol className="flex w-max gap-2">
          {TIERS.map((number) => {
            const rewards = SEASON_PASS_REWARDS.filter((reward) => reward.tier === number);
            const free = rewards.find((reward) => !reward.premium);
            const plus = rewards.find((reward) => reward.premium);
            const reached = number <= tier;
            return (
              <li key={number} data-rail-item>
                <FocusableTile
                  focusKey={`hub:pass:${number}`}
                  role="group"
                  aria-label={`Nivel ${number} del pase${reached ? ", alcanzado" : ""}`}
                  className={cn(
                    "flex w-28 flex-col gap-2 rounded-2xl border p-2 tv:w-36",
                    number === tier + 1
                      ? "border-aura-1/60 bg-aura-1/10"
                      : reached
                        ? "border-white/12 bg-white/8"
                        : "border-white/6 bg-white/3",
                  )}
                >
                  <span
                    className={cn(
                      "self-center rounded-full px-2 text-caption font-semibold tabular-nums",
                      reached ? "bg-aura-1 text-black" : "bg-white/10 text-text-secondary",
                    )}
                  >
                    {number}
                  </span>
                  <RewardCell reward={free} claimed={free ? claimed(free) : false} locked={false} />
                  <RewardCell
                    reward={plus}
                    claimed={plus ? claimed(plus) : false}
                    locked={!premium}
                    plus
                  />
                </FocusableTile>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function RewardCell({
  reward,
  claimed,
  locked,
  plus = false,
}: {
  reward: SeasonPassRewardDef | undefined;
  claimed: boolean;
  locked: boolean;
  plus?: boolean;
}) {
  if (!reward) {
    return <span aria-hidden className="h-20 rounded-xl border border-dashed border-white/6" />;
  }
  const Icon = KIND_ICON[reward.kind];
  return (
    <span
      className={cn(
        "relative flex h-20 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center",
        plus ? "bg-fuchsia-500/10 text-fuchsia-200" : "bg-aura-1/10 text-aura-1",
        !claimed && "opacity-60",
      )}
    >
      <Icon aria-hidden className="size-5" />
      <span className="line-clamp-2 text-[0.7rem] leading-tight text-text-primary tv:text-caption">
        {reward.label}
      </span>
      {claimed && (
        <span className="absolute top-1 right-1 grid size-4 place-items-center rounded-full bg-aura-1 text-black">
          <Check aria-hidden className="size-3" />
          <span className="sr-only">Conseguida</span>
        </span>
      )}
      {locked && !claimed && (
        <span className="absolute top-1 right-1 text-white/60">
          <Lock aria-hidden className="size-3.5" />
          <span className="sr-only">Bloqueada hasta el nivel {PREMIUM_LEVEL}</span>
        </span>
      )}
    </span>
  );
}
