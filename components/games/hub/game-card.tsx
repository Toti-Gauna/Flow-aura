"use client";

import { Users } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableLink } from "@/components/tv";
import type { GameEntry } from "@/lib/games/registry";
import { cn } from "@/lib/utils/cn";

import { hubCopy } from "./copy";
import { GameArt } from "./game-art";
import { KIND_ICONS } from "./icons";

/** Etiqueta de vidrio oscuro sobre el arte (jugadores, familia). */
export const artBadge =
  "inline-flex h-7 items-center gap-1.5 rounded-full bg-black/45 px-2.5 text-[0.6875rem] font-semibold tracking-wide whitespace-nowrap text-white inset-ring inset-ring-white/20";

/**
 * Tarjeta de un juego en el hub: arte generado (o su textura), nombre, bajada, jugadores y
 * familia. Es un link común (mouse, toque, Tab + Enter) y, en TV, un elemento de la
 * navegación espacial; el foco la agranda y le enciende el borde.
 */
export function HubGameCard({
  game,
  art,
  index = 0,
  initialFocus,
  className,
}: {
  game: GameEntry;
  art?: string;
  index?: number;
  initialFocus?: boolean;
  className?: string;
}) {
  const locale = useLocale();
  const t = hubCopy[locale];
  const KindIcon = KIND_ICONS[game.kind];
  return (
    <FocusableLink
      href={game.href}
      focusKey={`game:${game.slug}`}
      initialFocus={initialFocus}
      data-game={game.slug}
      className={cn(
        "group/game relative isolate flex aspect-[4/3] w-full flex-col justify-between overflow-hidden rounded-lg bg-surface-2 p-3 text-left ring-1 ring-white/12 outline-none tv:p-4",
        "transition-[transform,--tw-ring-color] duration-(--duration-fast) ease-(--ease-standard)",
        "hover:scale-[1.03] hover:ring-white/45 focus-visible:scale-[1.03] focus-visible:ring-2 focus-visible:ring-white/90",
        "data-[focused=true]:z-10 data-[focused=true]:scale-[1.06] data-[focused=true]:ring-3 data-[focused=true]:ring-white",
        "active:scale-[0.98]",
        className,
      )}
    >
      <GameArt
        colors={game.colors}
        icon={game.icon}
        art={art}
        delay={(index % 5) * 1.3}
        className="-z-10"
      />
      {/* Fundido inferior: el texto se lee sobre cualquier color. */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 bg-linear-to-t from-black/90 via-black/40 via-45% to-black/10"
      />
      <span className="flex flex-wrap items-center gap-1.5">
        <span className={artBadge}>
          <KindIcon aria-hidden className="size-3.5" />
          {t.kinds[game.kind].badge}
        </span>
        <span className={artBadge}>
          <Users aria-hidden className="size-3.5" />
          <span className="sr-only">{t.players(game.players)}</span>
          <span aria-hidden>{game.players}</span>
        </span>
      </span>
      <span className="flex flex-col gap-1">
        <span className="font-display text-lead leading-tight font-bold text-white">
          {game.name[locale]}
        </span>
        <span className="line-clamp-2 text-caption text-white/80">{game.pitch[locale]}</span>
      </span>
    </FocusableLink>
  );
}
