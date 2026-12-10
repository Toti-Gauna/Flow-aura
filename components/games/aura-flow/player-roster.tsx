"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { MAX_PLAYERS } from "@/lib/games/aura-flow/constants";
import type { PlayerView } from "@/lib/games/aura-flow/protocol";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { AuraOrb } from "./aura-orb";

const copy = defineCopy({
  es: { players: "Jugadores", options: ": opciones", free: "Libre" },
  en: { players: "Players", options: ": options", free: "Free" },
});

export interface PlayerRosterProps {
  players: readonly PlayerView[];
  youId?: string | null;
  /** Muestra los lugares libres hasta completar la sala. */
  showEmptySlots?: boolean;
  /** Si está, cada jugador es un botón (la TV lo usa para expulsar). */
  onSelect?: (player: PlayerView) => void;
  selectedId?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Equipo en la sala. Cada orbe se monta una sola vez por jugador, así la animación de
 * llegada se reproduce solo para quien acaba de entrar.
 */
export function PlayerRoster({
  players,
  youId = null,
  showEmptySlots = false,
  onSelect,
  selectedId = null,
  size = "md",
  className,
}: PlayerRosterProps) {
  const t = copy[useLocale()];
  const empty = showEmptySlots ? Math.max(0, MAX_PLAYERS - players.length) : 0;

  return (
    <ul
      className={cn("flex flex-wrap justify-center gap-x-5 gap-y-6", className)}
      aria-label={t.players}
    >
      {players.map((player) => {
        const orb = (
          <AuraOrb
            name={player.name}
            color={player.color}
            connected={player.connected}
            isHost={player.isHost}
            isYou={player.id === youId}
            size={size}
            landing
          />
        );
        return (
          <li key={player.id} className="flex justify-center">
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(player)}
                aria-pressed={selectedId === player.id}
                className={cn(
                  "rounded-xl p-2 transition-colors duration-(--duration-fast) hover:bg-white/5",
                  selectedId === player.id && "bg-white/8",
                )}
              >
                {orb}
                {/* El nombre accesible empieza con lo que se ve (WCAG 2.5.3). */}
                <span className="sr-only">{t.options}</span>
              </button>
            ) : (
              orb
            )}
          </li>
        );
      })}
      {Array.from({ length: empty }, (_, index) => (
        <li key={`empty-${index}`} className="flex flex-col items-center gap-2" aria-hidden>
          <span
            className={cn(
              "rounded-full border-2 border-dashed border-white/10",
              size === "lg" ? "size-24" : size === "md" ? "size-16" : "size-10",
            )}
          />
          <span className="text-caption text-text-secondary/60">{t.free}</span>
        </li>
      ))}
    </ul>
  );
}
