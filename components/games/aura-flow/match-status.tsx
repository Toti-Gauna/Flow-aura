import type { RoomView } from "@/lib/games/aura-flow/protocol";
import { PHASE_LABELS } from "@/lib/games/aura-flow/settings-options";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";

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

  return (
    <section
      aria-label="Estado de la partida"
      className={cn("flex flex-col items-center gap-6 text-center", className)}
    >
      <p className="text-caption tracking-[0.2em] text-text-secondary uppercase">
        {view.phase === "RESULTS"
          ? "Partida terminada"
          : `Ronda ${round}${view.totalRounds ? ` de ${view.totalRounds}` : ""}`}
      </p>
      <h2
        className={cn(
          "font-display font-semibold",
          size === "xl" ? "text-[min(5vw,9vh)]" : "text-headline",
        )}
      >
        {PHASE_LABELS[view.phase]}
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
            {youDraw ? "Te toca dibujar" : `Dibuja ${drawer.name}`}
          </p>
        </div>
      ) : null}

      <dl className="flex gap-8 text-body">
        {secondsLeft !== null ? <Stat label="Tiempo" value={`${secondsLeft} s`} /> : null}
        <Stat label="Aura" value={view.team.aura.toLocaleString("es-AR")} />
        <Stat label="Chispas" value={`${view.team.sparks}`} />
        {view.team.stars !== null && view.phase === "RESULTS" ? (
          <Stat label="Estrellas" value={`${view.team.stars} de 3`} />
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
