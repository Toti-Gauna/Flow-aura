"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useTvFocusable } from "@/components/tv";
import { formatClock, spokenClock } from "@/lib/player/playback";
import { cn } from "@/lib/utils/cn";

/** Un capítulo de la línea de tiempo (si el título los trae). */
export interface ScrubberChapter {
  /** Segundo en el que empieza. */
  start: number;
  title: string;
}

/** El capítulo al que pertenece un instante (el último que empezó antes). */
export function chapterAt(
  chapters: readonly ScrubberChapter[],
  time: number,
): ScrubberChapter | null {
  let found: ScrubberChapter | null = null;
  for (const chapter of chapters) {
    if (chapter.start <= time && (!found || chapter.start >= found.start)) found = chapter;
  }
  return found;
}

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
  /** Capítulos: marcas en la línea y su nombre en la burbuja. Sin datos, no se dibujan. */
  chapters?: readonly ScrubberChapter[];
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Línea de tiempo del player: una pista fina que engorda con el puntero o el foco, lo
 * descargado, el avance con el degradé del aura, una burbuja de vidrio con el tiempo (y el
 * capítulo, si hay) bajo el puntero o mientras se arrastra. Se maneja con mouse, touch, teclado (flechas, Inicio, Fin,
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
  chapters = [],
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
  const bubbleChapter = bubble !== null ? chapterAt(chapters, bubble) : null;
  const marks = duration > 0 ? chapters.filter((c) => c.start > 0 && c.start < duration) : [];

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
      className="group/scrub relative flex h-7 w-full cursor-pointer touch-none items-center outline-none select-none tv:h-10 mobile:h-9"
    >
      {/* Pista: fina en reposo; engorda con el puntero, el foco o al arrastrar. */}
      <div
        className={cn(
          "relative h-[3px] w-full overflow-hidden rounded-full bg-white/20 transition-[height] duration-(--duration-fast) ease-(--ease-standard) tv:h-1.5",
          "group-hover/scrub:h-1.5 group-focus-visible/scrub:h-1.5 group-data-scrubbing/scrub:h-2 group-data-[focused=true]/scrub:h-2.5",
        )}
      >
        <div
          data-part="buffered"
          className="absolute inset-y-0 left-0 rounded-full bg-white/28"
          style={{ width: `${percent(buffered)}%` }}
        />
        {/* Hasta dónde saltaría: una estela clara bajo el puntero. */}
        {hover !== null && drag === null && (
          <div
            className="absolute inset-y-0 left-0 bg-white/22"
            style={{ width: `${percent(hover)}%` }}
          />
        )}
        <div
          data-part="played"
          className="absolute inset-y-0 left-0 rounded-full bg-aura"
          style={{ width: `${percent(shown)}%` }}
        />
        {marks.map((chapter) => (
          <span
            key={chapter.start}
            aria-hidden
            className="absolute inset-y-0 w-0.5 bg-black/70"
            style={{ left: `${percent(chapter.start)}%` }}
          />
        ))}
      </div>
      {/* Perilla: un punto de luz con anillo (sin sombra). */}
      <div
        aria-hidden
        className={cn(
          "absolute top-1/2 size-4 [transform:translate(-50%,-50%)_scale(var(--thumb))] rounded-full bg-white ring-4 ring-white/25 transition-transform duration-(--duration-fast) ease-(--ease-standard) [--thumb:0] tv:size-5",
          "group-hover/scrub:[--thumb:1] group-focus-visible/scrub:[--thumb:1.15] group-data-scrubbing/scrub:[--thumb:1.25] group-data-[focused=true]/scrub:[--thumb:1.4] mobile:[--thumb:0.85]",
          "group-focus-visible/scrub:ring-aura-1/70 group-data-[focused=true]/scrub:ring-aura-1/80",
        )}
        style={{ left: `${percent(shown)}%` }}
      />
      {bubble !== null && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-full mb-3 flex max-w-56 [transform:translateX(-50%)] flex-col items-center gap-0.5 rounded-md bg-surface-1/90 px-2.5 py-1.5 text-center inset-ring inset-ring-white/16 backdrop-blur-md lite:backdrop-blur-none"
          style={{ left: `clamp(2.5rem, ${percent(bubble)}%, calc(100% - 2.5rem))` }}
        >
          {bubbleChapter && (
            <span className="max-w-full truncate text-[0.6875rem] font-medium text-text-secondary">
              {bubbleChapter.title}
            </span>
          )}
          <span className="font-display text-caption font-semibold text-text-primary tabular-nums tv:text-body">
            {formatClock(bubble)}
          </span>
        </span>
      )}
    </div>
  );
}
