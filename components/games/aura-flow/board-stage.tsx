"use client";

import type { AuraFlowClient } from "@/lib/games/aura-flow/client/session";
import type { RoomView } from "@/lib/games/aura-flow/protocol";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";
import { BoardCanvas } from "./board-canvas";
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
 * La TV durante una ronda: quién dibuja, la palabra enmascarada, el tiempo y la pizarra
 * ocupando todo lo posible en 16:9.
 */
export function BoardStage({
  client,
  view,
  secondsLeft,
}: {
  client: AuraFlowClient;
  view: RoomView;
  secondsLeft: number | null;
}) {
  const round = view.round;
  const drawer = view.players.find((player) => player.id === round?.drawerId) ?? null;
  const reveal = view.phase === "REVEAL";
  const shown = reveal ? round?.word : round?.mask;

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

        {reveal ? (
          <p className="font-display text-[min(3.4vw,6vh)] font-semibold" data-testid="board-word">
            {shown ?? ""}
          </p>
        ) : (
          <WordMask text={shown ?? ""} size="xl" data-testid="board-word" />
        )}

        <dl className="flex justify-end gap-10">
          <Stat
            label="Tiempo"
            value={secondsLeft !== null ? `${secondsLeft}` : "—"}
            urgent={view.phase === "DRAWING" && secondsLeft !== null && secondsLeft <= 10}
          />
          <Stat label="Aura" value={view.team.aura.toLocaleString("es-AR")} />
        </dl>
      </header>

      <div className="[container-type:size] grid min-h-0 flex-1 place-items-center">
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
        </BoardCanvas>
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
