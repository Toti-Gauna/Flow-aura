"use client";

import type { CSSProperties } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { auraColor } from "@/lib/games/aura-flow/palette";
import { defineCopy } from "@/lib/i18n/copy";
import { LOCALE_TAGS } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils/cn";

export interface AuraOrbProps {
  name: string;
  color: number;
  connected?: boolean;
  isHost?: boolean;
  isYou?: boolean;
  size?: "sm" | "md" | "lg";
  /** Reproduce la animación de llegada (orbe que cae y se asienta). */
  landing?: boolean;
  /** Muestra el nombre debajo del orbe. */
  showName?: boolean;
  className?: string;
}

const SIZES = {
  sm: "size-10 text-base",
  md: "size-16 text-2xl",
  lg: "size-24 text-4xl",
} as const;

const copy = defineCopy({
  es: {
    you: "vos",
    host: "anfitrión",
    offline: "desconectado",
    label: (name: string, color: string) => `${name}, color ${color}`,
    reconnecting: "Reconectando…",
    youTag: "Vos",
    hostTag: "Anfitrión",
  },
  en: {
    you: "you",
    host: "host",
    offline: "disconnected",
    label: (name: string, color: string) => `${name}, ${color.toLowerCase()} color`,
    reconnecting: "Reconnecting…",
    youTag: "You",
    hostTag: "Host",
  },
});

/** Avatar de jugador: un orbe de luz del color de su aura, con inicial y estado. */
export function AuraOrb({
  name,
  color,
  connected = true,
  isHost = false,
  isYou = false,
  size = "md",
  landing = false,
  showName = true,
  className,
}: AuraOrbProps) {
  const locale = useLocale();
  const t = copy[locale];
  const aura = auraColor(color);
  const colorName = aura.name[locale];
  const initial = Array.from(name.trim())[0]?.toLocaleUpperCase(LOCALE_TAGS[locale]) ?? "?";
  const status = [
    isYou ? t.you : null,
    isHost ? t.host : null,
    connected ? null : t.offline,
  ].filter(Boolean);
  const style = { "--orb": aura.hex } as CSSProperties;

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2",
        landing && "animate-orb-land motion-reduce:animate-fade-up",
        className,
      )}
      style={style}
    >
      <div className="relative">
        {connected ? (
          <span
            aria-hidden
            className="absolute -inset-3 animate-orb-breathe rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--orb)_55%,transparent)_0%,transparent_70%)] blur-md motion-reduce:animate-none"
          />
        ) : null}
        <span
          role="img"
          aria-label={`${t.label(name, colorName)}${status.length ? `, ${status.join(", ")}` : ""}`}
          className={cn(
            "relative flex items-center justify-center rounded-full font-display font-semibold text-bg transition-[filter,opacity] duration-(--duration-slow)",
            "bg-[radial-gradient(circle_at_32%_28%,#fff_0%,var(--orb)_38%,color-mix(in_oklab,var(--orb)_55%,#07070b)_100%)]",
            "shadow-[0_0_28px_-4px_var(--orb),inset_0_-6px_14px_rgb(0_0_0/0.35)]",
            isYou && "ring-2 ring-text-primary ring-offset-4 ring-offset-bg",
            !connected && "opacity-45 grayscale",
            SIZES[size],
          )}
        >
          {initial}
        </span>
        {isHost ? (
          <span
            aria-hidden
            className="absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full bg-warning text-bg shadow-[0_0_12px_-2px_var(--color-warning)]"
          >
            <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor">
              <path d="M2 12h12l1-8-4 3-3-5-3 5-4-3 1 8Z" />
            </svg>
          </span>
        ) : null}
      </div>
      {showName ? (
        <span className="flex max-w-[9rem] flex-col items-center text-center leading-tight">
          <span className="truncate text-body font-medium" aria-hidden>
            {name}
          </span>
          <span className="text-caption text-text-secondary" aria-hidden>
            {!connected ? t.reconnecting : isYou ? t.youTag : isHost ? t.hostTag : colorName}
          </span>
        </span>
      ) : null}
    </div>
  );
}
