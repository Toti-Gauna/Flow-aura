"use client";

import type { AuraFlowClient, FeedEntry } from "@/lib/games/aura-flow/client/session";
import type { RoomView } from "@/lib/games/aura-flow/protocol";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";
import { BoardCanvas } from "./board-canvas";
import { AuraMeter, GuessFeed, HintTokens, revealMessage, Sparks } from "./game-pieces";
import { PlayerRoster } from "./player-roster";
import { RoomCode } from "./room-code";
import { WordMask } from "./word-mask";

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
  const message = reveal ? revealMessage(view) : null;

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
              Ronda {(round?.index ?? 0) + 1}
              {view.totalRounds ? ` de ${view.totalRounds}` : ""}
            </p>
            <p className="truncate text-lead font-semibold">
              {drawer ? `Dibuja ${drawer.name}` : "Ronda en curso"}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-1">
          {reveal ? (
            <p
              className="font-display text-[min(3.4vw,6vh)] font-semibold"
              data-testid="board-word"
            >
              {shown ?? ""}
            </p>
          ) : (
            <WordMask text={shown ?? ""} size="xl" data-testid="board-word" />
          )}
          <p className="text-body text-text-secondary">{round?.category ?? ""}</p>
        </div>

        <div className="flex items-center justify-end gap-10">
          <div className="flex flex-col items-end gap-2 text-lead">
            <Sparks count={view.team.sparks} />
            <HintTokens left={view.team.hintsLeft} />
          </div>
          <dl>
            <Stat
              label="Tiempo"
              value={secondsLeft !== null ? `${secondsLeft}` : "—"}
              urgent={view.phase === "DRAWING" && secondsLeft !== null && secondsLeft <= 10}
            />
          </dl>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_min(26vw,30rem)] gap-[2vw]">
        <div className="[container-type:size] grid min-h-0 place-items-center">
          <BoardCanvas
            model={client.board}
            variant="board"
            role="img"
            aria-label={drawer ? `Pizarra: dibujo de ${drawer.name}` : "Pizarra"}
            style={{ width: "min(100cqw, 100cqh * 16 / 9)" }}
          >
            {view.phase === "CHOOSING" ? (
              <div className="absolute inset-0 grid animate-fade-up place-items-center">
                <p className="text-title text-text-secondary">
                  {drawer ? `${drawer.name} está eligiendo la palabra…` : "Eligiendo la palabra…"}
                </p>
              </div>
            ) : null}
            {message ? (
              <div
                className={cn(
                  "absolute inset-x-0 bottom-0 flex animate-fade-up flex-col items-center gap-1 bg-linear-to-t to-transparent px-8 pt-24 pb-8 text-center",
                  round?.outcome === "solved" ? "from-success/25" : "from-bg/90",
                )}
              >
                <p className="font-display text-[min(4vw,7vh)] font-semibold">{message.title}</p>
                <p className="text-lead text-text-secondary">{message.detail}</p>
              </div>
            ) : null}
          </BoardCanvas>
        </div>
        <aside aria-label="Equipo" className="flex min-h-0 flex-col gap-6">
          <AuraMeter team={view.team} size="xl" />
          <GuessFeed
            feed={feed}
            players={view.players}
            drawerId={round?.drawerId ?? null}
            size="xl"
            limit={9}
            className="min-h-0 flex-1 overflow-hidden"
          />
        </aside>
      </div>

      <footer className="flex items-center justify-between gap-8">
        <PlayerRoster players={view.players} size="sm" className="justify-start gap-x-6" />
        <div className="flex shrink-0 items-center gap-4 text-text-secondary">
          <span className="text-body">Sumate con</span>
          <RoomCode code={view.code} size="md" />
        </div>
      </footer>
    </main>
  );
}

function Stat({ label, value, urgent }: { label: string; value: string; urgent?: boolean }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <dt className="text-caption tracking-[0.14em] text-text-secondary uppercase">{label}</dt>
      <dd
        className={cn(
          "font-display text-title font-semibold tabular-nums",
          urgent && "text-danger",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
