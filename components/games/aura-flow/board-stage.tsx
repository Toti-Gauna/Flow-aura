"use client";

import { useRef } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import type { AuraFlowClient, FeedEntry } from "@/lib/games/aura-flow/client/session";
import type { RoomView } from "@/lib/games/aura-flow/protocol";
import { effectiveDrawSeconds } from "@/lib/games/aura-flow/settings-options";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";
import { BoardCanvas } from "./board-canvas";
import { AuraMeter, GuessFeed, HintTokens, revealMessage, Sparks, TimerRing } from "./game-pieces";
import { useNearMoment, useShake } from "./moments";
import { PlayerRoster } from "./player-roster";
import { RoomCode } from "./room-code";
import { useReducedMotion } from "./use-aura-flow";
import { WordMask } from "./word-mask";

const copy = defineCopy({
  es: {
    round: (index: number, total: number | null) => `Ronda ${index}${total ? ` de ${total}` : ""}`,
    draws: (name: string) => `Dibuja ${name}`,
    inProgress: "Ronda en curso",
    board: (name: string | null) => (name ? `Pizarra: dibujo de ${name}` : "Pizarra"),
    choosing: (name: string | null) =>
      name ? `${name} está eligiendo la palabra…` : "Eligiendo la palabra…",
    close: "¡Casi!",
    team: "Equipo",
    joinWith: "Sumate con",
  },
  en: {
    round: (index: number, total: number | null) => `Round ${index}${total ? ` of ${total}` : ""}`,
    draws: (name: string) => `${name} is drawing`,
    inProgress: "Round in progress",
    board: (name: string | null) => (name ? `Board: ${name}'s drawing` : "Board"),
    choosing: (name: string | null) =>
      name ? `${name} is choosing the word…` : "Choosing the word…",
    close: "So close!",
    team: "Team",
    joinWith: "Join with",
  },
});

/** Fases en las que la TV muestra la pizarra. */
export const BOARD_PHASES: ReadonlySet<RoomView["phase"]> = new Set([
  "CHOOSING",
  "DRAWING",
  "REVEAL",
]);

/**
 * La TV durante una ronda: quién dibuja, la palabra enmascarada, chispas, pistas y tiempo;
 * la pizarra en 16:9 y, al costado, el Aura del equipo y sus intentos.
 */
export function BoardStage({
  client,
  view,
  feed,
  secondsLeft,
}: {
  client: AuraFlowClient;
  view: RoomView;
  feed: readonly FeedEntry[];
  secondsLeft: number | null;
}) {
  const round = view.round;
  const drawer = view.players.find((player) => player.id === round?.drawerId) ?? null;
  const reveal = view.phase === "REVEAL";
  const shown = reveal ? round?.word : round?.mask;
  const locale = useLocale();
  const t = copy[locale];
  const message = reveal ? revealMessage(view, locale) : null;
  const solved = reveal && round?.outcome === "solved";
  const timedOut = reveal && round?.outcome === "unsolved";
  const reducedMotion = useReducedMotion();
  const near = useNearMoment(client);
  const boardRef = useRef<HTMLDivElement>(null);
  useShake(boardRef, near, !reducedMotion && view.phase === "DRAWING");

  return (
    <main
      id="main"
      className="flex h-[calc(100dvh_-_2*max(var(--safe-y),2rem))] w-full flex-col gap-[2vh]"
    >
      <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-8">
        <div className="flex min-w-0 items-center gap-4">
          {drawer ? (
            <AuraOrb name={drawer.name} color={drawer.color} size="sm" showName={false} />
          ) : null}
          <div className="min-w-0">
            <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">
              {t.round((round?.index ?? 0) + 1, view.totalRounds)}
            </p>
            <p className="truncate text-lead font-semibold">
              {drawer ? t.draws(drawer.name) : t.inProgress}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-1">
          <WordMask text={shown ?? ""} size="xl" data-testid="board-word" />
          <p className="text-body text-text-secondary">{round?.category ?? ""}</p>
        </div>

        <div className="flex items-center justify-end gap-10">
          <div className="flex flex-col items-end gap-2 text-lead">
            <Sparks count={view.team.sparks} />
            <HintTokens left={view.team.hintsLeft} />
          </div>
          <TimerRing
            seconds={view.phase === "DRAWING" ? secondsLeft : null}
            total={effectiveDrawSeconds(view.settings)}
            urgent={view.phase === "DRAWING" && secondsLeft !== null && secondsLeft <= 10}
            className="text-title"
          />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_min(26vw,30rem)] gap-[2vw]">
        <div className="[container-type:size] grid min-h-0 place-items-center">
          <div
            ref={boardRef}
            className={cn("relative", solved && "animate-board-breathe")}
            style={{ width: "min(100cqw, 100cqh * 16 / 9)" }}
          >
            <BoardCanvas
              model={client.board}
              variant="board"
              role="img"
              aria-label={t.board(drawer?.name ?? null)}
              data-moment={solved ? "solved" : timedOut ? "timeout" : undefined}
              className={cn("w-full", timedOut && "[&>canvas]:animate-ink-fade")}
            >
              {view.phase === "CHOOSING" ? (
                <div className="absolute inset-0 grid animate-fade-up place-items-center">
                  <p className="text-title text-text-secondary">
                    {t.choosing(drawer?.name ?? null)}
                  </p>
                </div>
              ) : null}
              {solved && !reducedMotion ? (
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-1/2 aspect-square w-full -translate-1/2 animate-light-wave rounded-full bg-[radial-gradient(circle,rgb(255_255_255/0.5),color-mix(in_oklab,var(--aura-1)_45%,transparent)_35%,transparent_70%)]"
                />
              ) : null}
              {near > 0 && view.phase === "DRAWING" ? (
                <p
                  key={near}
                  aria-hidden
                  className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2"
                >
                  <span className="block animate-pop-in rounded-full bg-warning px-6 py-2 font-display text-title font-bold text-bg shadow-[0_0_40px_var(--color-warning)]">
                    {t.close}
                  </span>
                </p>
              ) : null}
              {message ? (
                <div
                  className={cn(
                    "absolute inset-x-0 bottom-0 flex animate-fade-up flex-col items-center gap-1 bg-linear-to-t to-transparent px-8 pt-24 pb-8 text-center",
                    solved ? "from-success/25" : "from-bg/90",
                  )}
                  style={{ animationDelay: timedOut ? "600ms" : undefined }}
                >
                  <p className="font-display text-[min(4vw,7vh)] font-semibold">{message.title}</p>
                  <p className="text-lead text-text-secondary">{message.detail}</p>
                </div>
              ) : null}
            </BoardCanvas>
          </div>
        </div>
        <aside aria-label={t.team} className="flex min-h-0 flex-col gap-6">
          <AuraMeter team={view.team} size="xl" />
          <GuessFeed
            feed={feed}
            players={view.players}
            drawerId={round?.drawerId ?? null}
            size="xl"
            limit={9}
            settled={solved}
            className="min-h-0 flex-1 overflow-hidden"
          />
        </aside>
      </div>

      <footer className="flex items-center justify-between gap-8">
        <PlayerRoster players={view.players} size="sm" className="justify-start gap-x-6" />
        <div className="flex shrink-0 items-center gap-4 text-text-secondary">
          <span className="text-body">{t.joinWith}</span>
          <RoomCode code={view.code} size="md" />
        </div>
      </footer>
    </main>
  );
}
