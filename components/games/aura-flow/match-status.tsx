"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import type { RoomView } from "@/lib/games/aura-flow/protocol";
import { PHASE_LABELS } from "@/lib/games/aura-flow/settings-options";
import { defineCopy } from "@/lib/i18n/copy";
import { formatNumber } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";

const copy = defineCopy({
  es: {
    status: "Estado de la partida",
    over: "Partida terminada",
    round: (round: number, total: number | null) => `Ronda ${round}${total ? ` de ${total}` : ""}`,
    yourTurn: "Te toca dibujar",
    draws: (name: string) => `Dibuja ${name}`,
    time: "Tiempo",
    aura: "Aura",
    sparks: "Chispas",
    stars: "Estrellas",
    starsValue: (stars: number) => `${stars} de 3`,
  },
  en: {
    status: "Game status",
    over: "Game over",
    round: (round: number, total: number | null) => `Round ${round}${total ? ` of ${total}` : ""}`,
    yourTurn: "Your turn to draw",
    draws: (name: string) => `${name} is drawing`,
    time: "Time",
    aura: "Aura",
    sparks: "Sparks",
    stars: "Stars",
    starsValue: (stars: number) => `${stars} of 3`,
  },
});

export interface MatchStatusProps {
  view: RoomView;
  secondsLeft: number | null;
  size?: "md" | "xl";
  className?: string;
}

/** Resumen de la partida en curso: fase, ronda, quién dibuja, tiempo y Aura del equipo. */
export function MatchStatus({ view, secondsLeft, size = "md", className }: MatchStatusProps) {
  const drawer = view.players.find((player) => player.id === view.round?.drawerId) ?? null;
  const youDraw = view.you !== null && view.you === drawer?.id;
  const round = view.round ? view.round.index + 1 : view.roundsPlayed;
  const locale = useLocale();
  const t = copy[locale];

  return (
    <section
      aria-label={t.status}
      className={cn("flex flex-col items-center gap-6 text-center", className)}
    >
      <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">
        {view.phase === "RESULTS" ? t.over : t.round(round, view.totalRounds)}
      </p>
      <h2
        className={cn(
          "font-display font-semibold",
          size === "xl" ? "text-[min(5vw,9vh)]" : "text-headline",
        )}
      >
        {PHASE_LABELS[locale][view.phase]}
      </h2>

      {drawer && view.phase !== "RESULTS" ? (
        <div className="flex items-center gap-4">
          <AuraOrb name={drawer.name} color={drawer.color} size="sm" showName={false} />
          {/* Inicio de ronda: el nombre de quien dibuja se revela detrás de una máscara. */}
          <p
            key={view.round?.index}
            className={cn(
              size === "xl" ? "font-display text-headline font-semibold" : "text-lead",
              view.phase === "ROUND_INTRO" && "animate-mask-reveal",
            )}
          >
            {youDraw ? t.yourTurn : t.draws(drawer.name)}
          </p>
        </div>
      ) : null}

      <dl className="flex gap-8 text-body">
        {secondsLeft !== null ? <Stat label={t.time} value={`${secondsLeft} s`} /> : null}
        <Stat label={t.aura} value={formatNumber(locale, view.team.aura)} />
        <Stat label={t.sparks} value={`${view.team.sparks}`} />
        {view.team.stars !== null && view.phase === "RESULTS" ? (
          <Stat label={t.stars} value={t.starsValue(view.team.stars)} />
        ) : null}
      </dl>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <dt className="text-caption tracking-[0.14em] text-text-secondary uppercase">{label}</dt>
      <dd className="font-display text-title font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
