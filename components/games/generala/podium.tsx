"use client";

import { Trophy } from "lucide-react";

import { FocusableButton } from "@/components/tv";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

export interface PodiumRow {
  id: string;
  name: string;
  color: string;
  /** Puesto (1…): los empates lo comparten. */
  place: number;
  /** Puntos, fichas en la meta… lo que cuente el juego. */
  detail: string;
}

export interface PodiumProps {
  eyebrow: string;
  title: string;
  rows: readonly PodiumRow[];
  again: string;
  exit: string;
  onAgain(): void;
  onExit(): void;
  className?: string;
}

/**
 * Podio final de un juego de mesa en la pantalla grande: quién ganó, la tabla y los botones
 * de "Jugar de nuevo" y "Salir a Aura" (navegables con el control remoto).
 */
export function Podium({
  eyebrow,
  title,
  rows,
  again,
  exit,
  onAgain,
  onExit,
  className,
}: PodiumProps) {
  return (
    <section
      data-testid="mesa-podium"
      className={cn(
        "glass-strong flex w-full max-w-2xl animate-ui-pop-in flex-col items-center gap-7 rounded-xl p-8 text-center tv:p-10",
        className,
      )}
    >
      <header className="flex flex-col items-center gap-3">
        <span
          aria-hidden
          className="grid size-16 place-items-center rounded-full bg-aura text-bg inset-ring inset-ring-white/30"
        >
          <Trophy className="size-8" />
        </span>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="text-aura font-display text-headline font-semibold">{title}</h1>
      </header>
      <ol className="flex w-full flex-col gap-2.5">
        {rows.map((row) => (
          <li
            key={row.id}
            className={cn(
              "glass-flat flex items-center gap-4 rounded-lg px-4 py-3 text-left",
              row.place === 1 && "inset-ring inset-ring-white/30",
            )}
            style={
              row.place === 1
                ? {
                    backgroundImage: `linear-gradient(90deg, color-mix(in oklab, ${row.color} 34%, transparent), transparent 85%)`,
                  }
                : undefined
            }
          >
            <span className="w-8 text-center font-display text-title font-semibold text-text-secondary">
              {row.place}
            </span>
            <span
              aria-hidden
              className="grid size-10 shrink-0 place-items-center rounded-full text-body font-bold text-bg inset-ring inset-ring-white/40"
              style={{ backgroundColor: row.color }}
            >
              {row.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 truncate text-lead font-semibold">{row.name}</span>
            <span className="text-body text-text-secondary tabular-nums">{row.detail}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap justify-center gap-3">
        <FocusableButton initialFocus className={buttonVariants({ size: "lg" })} onClick={onAgain}>
          {again}
        </FocusableButton>
        <FocusableButton
          className={buttonVariants({ size: "lg", variant: "secondary" })}
          onClick={onExit}
        >
          {exit}
        </FocusableButton>
      </div>
    </section>
  );
}
