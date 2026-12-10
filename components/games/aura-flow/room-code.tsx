"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { pick } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

export interface RoomCodeProps {
  code: string;
  size?: "md" | "xl";
  className?: string;
}

/** Código de sala en fichas grandes, legible a varios metros de la TV. */
export function RoomCode({ code, size = "xl", className }: RoomCodeProps) {
  const letters = Array.from(code);
  const label = pick(useLocale(), { es: "Código de sala", en: "Room code" });
  return (
    <p
      role="group"
      className={cn("flex gap-2", size === "xl" && "gap-3", className)}
      aria-label={`${label}: ${letters.join(" ")}`}
    >
      {letters.map((letter, index) => (
        <span
          key={index}
          aria-hidden
          className={cn(
            "flex items-center justify-center rounded-md border border-white/10 bg-surface-2 font-display font-semibold text-text-primary shadow-glow-sm",
            size === "xl" ? "h-[1.4em] w-[1.1em] text-[min(6vw,9vh)]" : "size-12 text-2xl",
          )}
        >
          {letter}
        </span>
      ))}
    </p>
  );
}
