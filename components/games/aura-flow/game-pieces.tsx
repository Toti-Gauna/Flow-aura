import type { FeedEntry } from "@/lib/games/aura-flow/client/session";
import { HINTS_PER_GAME, SPARKS_PER_GAME } from "@/lib/games/aura-flow/constants";
import { auraColor } from "@/lib/games/aura-flow/palette";
import type { PlayerView, RoomView, TeamView } from "@/lib/games/aura-flow/protocol";
import { cn } from "@/lib/utils/cn";

/**
 * Piezas de la partida compartidas por la TV y los celulares: intentos del equipo, barra
 * de Aura, fichas de pista, chispas, revelación y resultados.
 */

type Size = "md" | "xl";

// ── Intentos ────────────────────────────────────────────────────────────────

export function GuessFeed({
  feed,
  players,
  drawerId,
  size = "md",
  limit = 8,
  settled = false,
  className,
}: {
  feed: readonly FeedEntry[];
  players: readonly PlayerView[];
  drawerId: string | null;
  size?: Size;
  limit?: number;
  /** Ronda resuelta: los intentos se funden y queda a la vista quién acertó. */
  settled?: boolean;
  className?: string;
}) {
  const byId = new Map(players.map((player) => [player.id, player]));
  const nameOf = (id: string) => byId.get(id)?.name ?? "Alguien";
  const entries = feed.slice(-limit);
  return (
    <ol
      aria-label="Intentos del equipo"
      aria-live="polite"
      className={cn("flex flex-col justify-end gap-2", size === "xl" && "gap-3", className)}
    >
      {entries.length === 0 ? (
        <li className="text-text-secondary">Los intentos del equipo aparecen acá.</li>
      ) : null}
      {entries.map((entry) => {
        const bubble = cn(
          "flex animate-fade-up items-center gap-3 rounded-2xl border px-4 py-2",
          "transition-[opacity,filter] duration-(--duration-cinematic)",
          size === "xl" ? "text-lead" : "text-body",
          settled && entry.kind !== "solved" && "opacity-30 blur-[1px]",
        );
        switch (entry.kind) {
          case "guess": {
            const player = byId.get(entry.playerId);
            return (
              <li
                key={entry.id}
                className={cn(
                  bubble,
                  entry.near ? "border-warning/50 bg-warning/12" : "border-white/8 bg-surface-1/80",
                )}
              >
                <Dot color={player?.color ?? 0} />
                <span className="shrink-0 font-semibold">{nameOf(entry.playerId)}</span>
                <span className="min-w-0 truncate text-text-secondary">{entry.text}</span>
                {entry.near ? (
                  <span className="ml-auto shrink-0 rounded-full bg-warning px-2 text-caption font-bold text-bg">
                    ¡Casi!
                  </span>
                ) : null}
              </li>
            );
          }
          case "solved":
            return (
              <li key={entry.id} className={cn(bubble, "border-success/50 bg-success/15")}>
                <Dot color={byId.get(entry.playerId)?.color ?? 0} />
                <span className="font-semibold whitespace-nowrap">¡Lo tenemos!</span>
                <span className="min-w-0 truncate text-text-secondary">
                  {nameOf(entry.playerId)}
                </span>
                <span className="ml-auto font-semibold tabular-nums">+{entry.points}</span>
              </li>
            );
          case "hint":
            return (
              <li key={entry.id} className={cn(bubble, "border-brand-cyan/40 bg-brand-cyan/10")}>
                <span className="font-semibold">Pista</span>
                <span className="tracking-[0.2em] text-text-secondary">{entry.mask}</span>
              </li>
            );
          case "passed":
            return (
              <li key={entry.id} className={cn(bubble, "border-white/8 bg-surface-1/80")}>
                <span className="text-text-secondary">
                  {drawerId ? nameOf(drawerId) : "Quien dibuja"} pasó la palabra
                </span>
              </li>
            );
          case "cheat":
            return (
              <li key={entry.id} className={cn(bubble, "border-danger/40 bg-danger/10")}>
                <span className="text-text-secondary">
                  Reporte de trampa {entry.count} de {entry.needed}
                </span>
              </li>
            );
        }
      })}
    </ol>
  );
}

function Dot({ color }: { color: number }) {
  const hex = auraColor(color).hex;
  return (
    <span
      aria-hidden
      className="size-3 shrink-0 rounded-full"
      style={{ backgroundColor: hex, boxShadow: `0 0 10px ${hex}` }}
    />
  );
}

// ── Aura, pistas y chispas ──────────────────────────────────────────────────

/** Barra de Aura del equipo con las marcas de las estrellas (50 %, 75 % y 100 %). */
export function AuraMeter({
  team,
  size = "md",
  className,
}: {
  team: TeamView;
  size?: Size;
  className?: string;
}) {
  const ratio = team.maxAura > 0 ? Math.min(1, team.aura / team.maxAura) : 0;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-caption tracking-[0.14em] text-text-secondary uppercase">Aura</span>
        <span
          className={cn(
            "font-display font-semibold tabular-nums",
            size === "xl" ? "text-title" : "text-lead",
          )}
        >
          {team.aura.toLocaleString("es-AR")}
          {team.combo > 1 ? (
            <span className="ml-2 text-body text-warning">combo ×{team.combo}</span>
          ) : null}
        </span>
      </div>
      <div
        role="meter"
        aria-label="Aura del equipo"
        aria-valuemin={0}
        aria-valuemax={team.maxAura}
        aria-valuenow={team.aura}
        className={cn(
          "relative overflow-hidden rounded-full bg-white/8",
          size === "xl" ? "h-3" : "h-2",
        )}
      >
        {/* Resorte "bouncy": la barra se pasa un poco y vuelve (curva con rebote). */}
        <div
          className="h-full rounded-full bg-aura shadow-glow-md transition-[width] duration-900 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          style={{ width: `${ratio * 100}%` }}
        />
        {team.aura > 0 ? (
          <span
            key={team.aura}
            aria-hidden
            className="absolute inset-0 animate-meter-pulse rounded-full bg-white/40"
          />
        ) : null}
        {team.stars !== null
          ? [0.5, 0.75].map((mark) => (
              <span
                key={mark}
                aria-hidden
                className="absolute top-0 h-full w-0.5 bg-bg/70"
                style={{ left: `${mark * 100}%` }}
              />
            ))
          : null}
      </div>
    </div>
  );
}

/** Temporizador circular: el anillo se vacía y late en los últimos 10 segundos. */
export function TimerRing({
  seconds,
  total,
  urgent,
  className,
}: {
  seconds: number | null;
  total: number;
  urgent: boolean;
  className?: string;
}) {
  const ratio = seconds === null || total <= 0 ? 1 : Math.min(1, seconds / total);
  const circumference = 2 * Math.PI * 44;
  return (
    <div
      role="timer"
      aria-label={seconds === null ? "Tiempo" : `Quedan ${seconds} segundos`}
      className={cn("relative grid size-[2.6em] place-items-center", className)}
    >
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90">
        <circle cx="50" cy="50" r="44" className="fill-none stroke-white/8" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r="44"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          className={cn(
            "fill-none transition-[stroke-dashoffset] duration-300 ease-linear",
            urgent ? "stroke-danger" : "stroke-brand-cyan",
          )}
        />
      </svg>
      <span
        className={cn(
          "font-display text-[0.9em] font-semibold tabular-nums",
          urgent && "animate-timer-urgent text-danger",
        )}
      >
        {seconds ?? "—"}
      </span>
    </div>
  );
}

export function HintTokens({ left, className }: { left: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`${left} ${left === 1 ? "pista disponible" : "pistas disponibles"}`}
      className={cn("inline-flex items-center gap-1.5", className)}
    >
      {Array.from({ length: HINTS_PER_GAME }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "grid size-[1.4em] place-items-center rounded-full border text-[0.7em] font-bold",
            i < left
              ? "border-brand-cyan/60 bg-brand-cyan/20 text-brand-cyan"
              : "border-white/10 text-text-secondary/40",
          )}
        >
          ?
        </span>
      ))}
    </span>
  );
}

export function Sparks({ count, className }: { count: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`${count} ${count === 1 ? "chispa" : "chispas"}`}
      className={cn("inline-flex items-center gap-1", className)}
    >
      {Array.from({ length: SPARKS_PER_GAME }, (_, i) => (
        <svg
          key={i}
          aria-hidden
          viewBox="0 0 24 24"
          className={cn(
            "size-[1.2em]",
            i < count ? "fill-warning drop-shadow-[0_0_6px_var(--color-warning)]" : "fill-white/12",
          )}
        >
          <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
        </svg>
      ))}
    </span>
  );
}

export function Stars({ count, className }: { count: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`${count} de 3 estrellas`}
      className={cn("inline-flex items-center gap-[0.2em]", className)}
    >
      {[0, 1, 2].map((i) => (
        <svg
          key={i}
          aria-hidden
          viewBox="0 0 24 24"
          className={cn(
            "size-[1em] animate-orb-land",
            i < count
              ? "fill-warning drop-shadow-[0_0_14px_var(--color-warning)]"
              : "fill-white/10",
          )}
          style={{ animationDelay: `${i * 180}ms` }}
        >
          <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
        </svg>
      ))}
    </span>
  );
}

// ── Revelación y resultados ─────────────────────────────────────────────────

/** Mensaje de la revelación: quién acertó, o por qué no se resolvió. */
export function revealMessage(view: RoomView): { title: string; detail: string } {
  const round = view.round;
  const solver = view.players.find((player) => player.id === round?.solvedBy);
  switch (round?.outcome) {
    case "solved":
      return {
        title: "¡Lo tenemos!",
        detail: `${solver?.name ?? "El equipo"} acertó · +${round.points} de Aura`,
      };
    case "voided":
      return { title: "Ronda anulada", detail: "El equipo reportó trampa. No se pierde nada." };
    default:
      return { title: "Se acabó el tiempo", detail: "El equipo pierde una chispa." };
  }
}

export function ResultsSummary({
  view,
  size = "md",
  className,
}: {
  view: RoomView;
  size?: Size;
  className?: string;
}) {
  const result = view.result;
  const team = view.team;
  const stars = result?.stars ?? team.stars;
  const stats: [string, string][] = [
    ["Aura", (result?.aura ?? team.aura).toLocaleString("es-AR")],
    [
      "Adivinadas",
      `${result?.solvedCount ?? team.solvedCount} de ${result?.playedCount ?? team.playedCount}`,
    ],
    ["Mejor combo", `×${result?.bestCombo ?? team.bestCombo}`],
  ];
  return (
    <section
      aria-label="Resultados"
      className={cn("flex flex-col items-center gap-6 text-center", className)}
    >
      {stars !== null ? (
        <Stars count={stars} className={size === "xl" ? "text-[min(9vw,16vh)]" : "text-7xl"} />
      ) : (
        <p className="font-display text-headline font-semibold">
          {result?.roundsPlayed ?? view.roundsPlayed} rondas
        </p>
      )}
      <h2
        className={cn(
          "font-display font-semibold",
          size === "xl" ? "text-[min(4vw,7vh)]" : "text-headline",
        )}
      >
        {resultTitle(stars)}
      </h2>
      <dl
        className={cn(
          "flex flex-wrap justify-center gap-x-10 gap-y-4",
          size === "xl" ? "text-lead" : "text-body",
        )}
      >
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-col items-center gap-1">
            <dt className="text-caption tracking-[0.14em] text-text-secondary uppercase">
              {label}
            </dt>
            <dd className="font-display text-title font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function resultTitle(stars: number | null): string {
  if (stars === null) return "¡Qué maratón!";
  return ["Fue un buen calentamiento", "¡Buen equipo!", "¡Equipazo!", "¡Aura perfecta!"][stars]!;
}
