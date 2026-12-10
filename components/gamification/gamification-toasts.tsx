"use client";

import { CircleCheck, Gift, Snowflake, Sparkles, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { RARITY as CARD_RARITY, rarityFor } from "@/lib/collectibles/deck";
import { achievementText, questText, rewardLabel } from "@/lib/gamification/catalog";
import type { Outcome } from "@/lib/gamification/engine";
import { tierFor } from "@/lib/gamification/levels";
import { onOutcome } from "@/lib/gamification/store";
import { defineCopy } from "@/lib/i18n/copy";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

import { achievementIcon, RARITY_STYLE } from "./visuals";

interface ToastItem {
  id: number;
  title: string;
  detail: string;
  xp: number;
  color: string;
  icon: LucideIcon;
  /** Subir de nivel: más grande. */
  big?: boolean;
}

const VISIBLE = 3;
const DURATION_MS = 5200;
const MAX_PER_OUTCOME = 5;
let nextId = 0;

const copy = defineCopy({
  es: {
    level: (level: number) => `¡Nivel ${level}!`,
    newTier: (tier: string) => `Nuevo rango: ${tier}`,
    tier: (tier: string) => `Rango ${tier}`,
    achievement: (rarity: string) => `Logro ${rarity}`,
    quest: "Misión cumplida",
    card: (number: number) => `Carta #${number}`,
    cardDetail: (rarity: string) => `Nueva carta ${rarity} para el álbum`,
    streakKept: "Tu racha sigue",
    freezesUsed: (count: number) =>
      count === 1 ? "Usaste un congelador" : `Usaste ${count} congeladores`,
    freezeEarned: "Congelador de racha",
    freezeDetail: "Te cubre un día sin mirar",
    pass: "Pase de temporada",
  },
  en: {
    level: (level: number) => `Level ${level}!`,
    newTier: (tier: string) => `New rank: ${tier}`,
    tier: (tier: string) => `Rank ${tier}`,
    achievement: (rarity: string) => `${rarity[0]?.toUpperCase()}${rarity.slice(1)} achievement`,
    quest: "Quest complete",
    card: (number: number) => `Card #${number}`,
    cardDetail: (rarity: string) => `New ${rarity} card for the album`,
    streakKept: "Your streak lives on",
    freezesUsed: (count: number) =>
      count === 1 ? "You used a streak freeze" : `You used ${count} streak freezes`,
    freezeEarned: "Streak freeze",
    freezeDetail: "Covers a day without watching",
    pass: "Season pass",
  },
});

/** Lo que pasó → avisos (los más importantes primero). */
export function toastsFor(
  outcome: Outcome,
  locale: Locale = DEFAULT_LOCALE,
): Omit<ToastItem, "id">[] {
  const t = copy[locale];
  const items: Omit<ToastItem, "id">[] = [];
  if (outcome.level !== null) {
    const tier = tierFor(outcome.level);
    const before = tierFor(outcome.level - 1);
    items.push({
      title: t.level(outcome.level),
      detail: tier.key !== before.key ? t.newTier(tier.name[locale]) : t.tier(tier.name[locale]),
      xp: 0,
      color: tier.colors[0],
      icon: Sparkles,
      big: true,
    });
  }
  for (const achievement of outcome.achievements) {
    const rarity = RARITY_STYLE[achievement.rarity];
    items.push({
      title: achievementText(achievement, locale).name,
      detail: t.achievement(rarity.label[locale]),
      xp: achievement.xp,
      color: rarity.color,
      icon: achievementIcon(achievement.icon),
    });
  }
  for (const quest of outcome.quests) {
    items.push({
      title: questText(quest, locale).name,
      detail: t.quest,
      xp: quest.xp,
      color: "#00ddb3",
      icon: CircleCheck,
    });
  }
  for (const number of outcome.cards) {
    const rarity = CARD_RARITY[rarityFor(number - 1)];
    items.push({
      title: t.card(number),
      detail: t.cardDetail(rarity.label[locale].toLocaleLowerCase(locale)),
      xp: 0,
      color: rarity.frame[0],
      icon: Sparkles,
    });
  }
  if (outcome.freezesUsed > 0) {
    items.push({
      title: t.streakKept,
      detail: t.freezesUsed(outcome.freezesUsed),
      xp: 0,
      color: "#60a5fa",
      icon: Snowflake,
    });
  }
  if (outcome.freezesEarned > 0) {
    items.push({
      title: t.freezeEarned,
      detail: t.freezeDetail,
      xp: 0,
      color: "#60a5fa",
      icon: Snowflake,
    });
  }
  if (outcome.rewards.length > 0) {
    items.push({
      title: t.pass,
      detail: outcome.rewards
        .slice(0, 2)
        .map((reward) => rewardLabel(reward, locale))
        .join(" · "),
      xp: 0,
      color: "#f472b6",
      icon: Gift,
    });
  }
  return items.slice(0, MAX_PER_OUTCOME);
}

/**
 * Avisos de la gamificación: subir de nivel, logros, misiones, cartas, racha y pase. Se
 * anuncian a los lectores de pantalla sin robar el foco y se van solos.
 */
export function GamificationToasts() {
  const reduce = usePrefersReducedMotion();
  const [queue, setQueue] = useState<ToastItem[]>([]);
  const locale = useLocale();

  useEffect(
    () =>
      onOutcome((outcome) => {
        const items = toastsFor(outcome, locale).map((item) => ({ ...item, id: ++nextId }));
        if (items.length > 0) setQueue((current) => [...current, ...items]);
      }),
    [locale],
  );

  const visible = queue.slice(0, VISIBLE);
  const firstId = visible[0]?.id;
  useEffect(() => {
    if (firstId === undefined) return;
    const timer = window.setTimeout(
      () => setQueue((current) => current.filter((item) => item.id !== firstId)),
      DURATION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [firstId]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[90] flex w-[min(22rem,calc(100vw-2rem))] flex-col-reverse gap-2 tv:top-(--safe-y) tv:right-(--safe-x) tv:bottom-auto tv:w-[26rem] tv:flex-col desktop:right-6 desktop:bottom-6"
    >
      <AnimatePresence initial={false}>
        {visible.map((item) => (
          <motion.div
            key={item.id}
            layout={!reduce}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
            transition={
              reduce ? { duration: 0.12 } : { type: "spring", stiffness: 400, damping: 30 }
            }
            className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-white/10 bg-surface-2/95 p-3 shadow-[0_18px_40px_rgb(0_0_0/0.45)] backdrop-blur-md lite:backdrop-blur-none"
            style={{ boxShadow: `0 0 0 1px ${item.color}33, 0 18px 40px rgb(0 0 0 / 0.45)` }}
          >
            <span
              aria-hidden
              className="absolute inset-y-0 left-0 w-1"
              style={{ backgroundColor: item.color }}
            />
            <span
              aria-hidden
              className={`grid shrink-0 place-items-center rounded-xl ${item.big ? "size-12" : "size-10"}`}
              style={{ backgroundColor: `${item.color}26`, color: item.color }}
            >
              <item.icon className={item.big ? "size-6" : "size-5"} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span
                className={`truncate font-display font-semibold text-text-primary ${item.big ? "text-title" : "text-body"}`}
              >
                {item.title}
              </span>
              <span className="truncate text-caption text-text-secondary">{item.detail}</span>
            </span>
            {item.xp > 0 && (
              <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-caption font-semibold text-text-primary tabular-nums">
                +{item.xp} XP
              </span>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
