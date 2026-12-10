"use client";

import { Gamepad2 } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { auraGlow, auraGradient } from "@/lib/aura";
import type { GameSummary } from "@/lib/home/types";

import { CardShell } from "./card-shell";

/** Acceso a un juego de la plataforma: el aura de la marca y la invitación a jugar. */
export function GameCard({ game, initialFocus }: { game: GameSummary; initialFocus?: boolean }) {
  const play = useLocale() === "en" ? "Play" : "Jugar";
  return (
    <CardShell
      href={game.href}
      focusKey={`games:${game.id}`}
      palette={game.palette}
      label={`${play} ${game.title}: ${game.description}`}
      initialFocus={initialFocus}
      activeScale={1.05}
      className="aspect-video w-72 tv:w-[23rem] desktop:w-80"
    >
      <div
        aria-hidden
        style={{
          backgroundImage: `${auraGlow(game.palette, 0.9)}, ${auraGradient(game.palette, 135)}`,
        }}
        className="absolute inset-0 opacity-70"
      />
      <div className="absolute inset-0 bg-linear-to-t from-bg/90 via-bg/30 to-transparent" />
      <Gamepad2
        aria-hidden
        className="absolute top-4 right-4 size-8 text-text-primary/80 tv:size-10"
      />
      <div className="relative flex h-full flex-col justify-end gap-1 p-4">
        <p className="font-display text-lead leading-tight font-bold text-text-primary">
          {game.title}{" "}
        </p>
        <p className="line-clamp-2 text-caption text-text-secondary">{game.description}</p>
      </div>
    </CardShell>
  );
}
