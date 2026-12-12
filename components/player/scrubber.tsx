"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useTvFocusable } from "@/components/tv";
import { formatClock, spokenClock } from "@/lib/player/playback";
import { cn } from "@/lib/utils/cn";

export interface ScrubberProps {
  current: number;
  duration: number;
  buffered: number;
  /** Salto de las flechas (segundos). */
  step?: number;
  onSeek: (time: number) => void;
  /** Mientras se arrastra (para no ocultar los controles). */
  onScrubChange?: (scrubbing: boolean) => void;
  focusKey?: string;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Línea de tiempo del player: avance, lo descargado y una burbuja con el tiempo bajo el
 * puntero o mientras se arrastra. Se maneja con mouse, touch, teclado (flechas, Inicio, Fin,
 * Re Pág/Av Pág) y, en TV, con izquierda/derecha del control.
 */
export function Scrubber({
  current,
  duration,
  buffered,
  step = 10,
  onSeek,
  onScrubChange,
  focusKey = "player:scrubber",
}: ScrubberProps) {
  const track = useRef<HTMLDivElement>(null);
  const locale = useLocale();
  const [drag, setDrag] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const seekBy = (delta: number) => onSeek(clamp(current + delta, 0, duration));
  const { ref, tv } = useTvFocusable<HTMLDivElement>({
    focusKey,
    remember: false,
    onArrowPress: (direction) => {
      if (direction === "left" || direction === "right") {
        seekBy(direction === "left" ? -step : step);
        return false;
      }
      return true;
    },
  });

  const timeAt = (clientX: number) => {
    const rect = track.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || duration <= 0) return 0;
    return clamp(((clientX - rect.left) / rect.width) * duration, 0, duration);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || duration <= 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag(timeAt(event.clientX));
    onScrubChange?.(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const time = timeAt(event.clientX);
    if (drag !== null) setDrag(time);
    else if (event.pointerType === "mouse") setHover(time);
  };
  const finish = (event: PointerEvent<HTMLDivElement>, commit: boolean) => {
    if (drag === null) return;
    if (commit) onSeek(timeAt(event.clientX));
    setDrag(null);
    onScrubChange?.(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // En TV las flechas las resuelve la navegación espacial (onArrowPress).
    if (tv) return;
    const jumps: Record<string, number> = {
      ArrowLeft: -step,
      ArrowDown: -step,
      ArrowRight: step,
      ArrowUp: step,
      PageDown: -60,
      PageUp: 60,
    };
    if (event.key in jumps) seekBy(jumps[event.key] ?? 0);
    else if (event.key === "Home") onSeek(0);
    else if (event.key === "End") onSeek(Math.max(0, duration - 1));
    else return;
    // Sin esto, los atajos globales del player también lo moverían.
    event.preventDefault();
    event.stopPropagation();
  };

  const shown = drag ?? current;
  const percent = (time: number) => (duration > 0 ? clamp((time / duration) * 100, 0, 100) : 0);
  const bubble = drag ?? hover;

  return (
    <div
      ref={(node) => {
        track.current = node;
        ref.current = node;
      }}
      role="slider"
      tabIndex={0}
      aria-label={locale === "en" ? "Position" : "Posición"}
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(shown)}
      aria-valuetext={`${spokenClock(shown, locale)} ${locale === "en" ? "of" : "de"} ${spokenClock(duration, locale)}`}
      data-scrubbing={drag !== null || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)}
      onPointerLeave={() => setHover(null)}
      onKeyDown={onKeyDown}
      className={cn(
        "group/scrub relative flex h-6 w-full cursor-pointer touch-none items-center outline-none select-none tv:h-10",
      )}
    >
      <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/22 transition-[height] duration-(--duration-fast) group-hover/scrub:h-1.5 group-focus-visible/scrub:h-1.5 group-data-scrubbing/scrub:h-1.5 group-data-[focused=true]/scrub:h-2 tv:h-1.5">
        <div
          className="absolute inset-y-0 left-0 bg-white/30"
          style={{ width: `${percent(buffered)}%` }}
        />
        <div
          className="absolute inset-y-0 left-0 bg-aura"
          style={{ width: `${percent(shown)}%` }}
        />
      </div>
      <div
        aria-hidden
        className={cn(
          "absolute top-1/2 size-3.5 [transform:translate(-50%,-50%)_scale(var(--thumb))] rounded-full bg-text-primary shadow-glow-sm transition-transform duration-(--duration-fast) [--thumb:0]",
          "group-hover/scrub:[--thumb:1] group-focus-visible/scrub:[--thumb:1.25] group-data-scrubbing/scrub:[--thumb:1.25] group-data-[focused=true]/scrub:[--thumb:1.5] tv:size-4",
          "group-focus-visible/scrub:ring-2 group-focus-visible/scrub:ring-aura-1 group-data-[focused=true]/scrub:ring-2 group-data-[focused=true]/scrub:ring-aura-1",
        )}
        style={{ left: `${percent(shown)}%` }}
      />
      {bubble !== null && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-full mb-2 [transform:translateX(-50%)] rounded-md bg-surface-1/95 px-2 py-1 font-display text-caption font-semibold text-text-primary tabular-nums inset-ring inset-ring-white/14"
          style={{ left: `${percent(bubble)}%` }}
        >
          {formatClock(bubble)}
        </span>
      )}
    </div>
  );
}
