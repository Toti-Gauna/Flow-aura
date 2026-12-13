"use client";

import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableLink, FocusRoot } from "@/components/tv";
import type { GameEntry } from "@/lib/games/registry";
import { cn } from "@/lib/utils/cn";

import { FALLBACK_GAME_ICON, GAME_ICONS } from "./icons";

/** A dónde vuelve un juego: el hub. */
export const GAMES_HUB_HREF = "/aura";

/**
 * Marco a pantalla completa que comparten los juegos (viven fuera de la navegación principal,
 * como el player): luz ambiente con los dos colores del juego, una barra con "volver a Aura",
 * el nombre y un lugar para acciones (`actions`), y el contenido en `<main id="main">`. En TV
 * activa la navegación con el control y Back vuelve al hub; respeta el área segura.
 */
export function GameShell({
  game,
  actions,
  children,
  className,
}: {
  game: Pick<GameEntry, "name" | "colors" | "icon">;
  /** A la derecha de la barra: marcador, sonido, etc. */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const locale = useLocale();
  const Icon = GAME_ICONS[game.icon] ?? FALLBACK_GAME_ICON;
  const [from, to] = game.colors;
  return (
    <FocusRoot sections={[]} home={GAMES_HUB_HREF} menu={false}>
      <div className="relative isolate flex min-h-dvh flex-col bg-bg px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-[max(env(safe-area-inset-bottom),1rem)] sm:px-8 tv:px-(--safe-x) tv:py-(--safe-y)">
        {/* Luz ambiente: dos focos con los colores del juego sobre el lienzo. */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 -z-10 opacity-45 lite:opacity-30"
          style={{
            backgroundImage: [
              `radial-gradient(70% 55% at 12% 0%, color-mix(in oklab, ${from} 55%, transparent), transparent 70%)`,
              `radial-gradient(60% 50% at 100% 100%, color-mix(in oklab, ${to} 45%, transparent), transparent 70%)`,
            ].join(", "),
          }}
        />
        <header className="flex min-h-12 items-center gap-3">
          <FocusableLink
            href={GAMES_HUB_HREF}
            focusKey="game-shell:back"
            aria-label={locale === "en" ? "Back to Aura" : "Volver a Aura"}
            className={cn(
              "glass-subtle flex h-11 shrink-0 items-center gap-2 rounded-full pr-4 pl-3 text-body font-medium text-text-primary outline-none",
              "transition-[background-color,transform] duration-(--duration-fast) hover:bg-white/12",
              "data-[focused=true]:scale-[1.06] data-[focused=true]:bg-white/20 data-[focused=true]:ring-2 data-[focused=true]:ring-white",
            )}
          >
            <ArrowLeft aria-hidden className="size-5" />
            <span aria-hidden>Aura</span>
          </FocusableLink>
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-md text-white inset-ring inset-ring-white/25"
              style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}
            >
              <Icon className="size-5" />
            </span>
            <h1 className="truncate font-display text-title font-semibold">{game.name[locale]}</h1>
          </div>
          {actions ? <div className="ml-auto flex items-center gap-2">{actions}</div> : null}
        </header>
        <main id="main" className={cn("flex flex-1 flex-col pt-4 sm:pt-6", className)}>
          {children}
        </main>
      </div>
    </FocusRoot>
  );
}
