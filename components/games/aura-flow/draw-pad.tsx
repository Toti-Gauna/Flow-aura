"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { AURA_PALETTE } from "@/lib/games/aura-flow/palette";
import type { BoardModel, StrokeMeta } from "@/lib/games/aura-flow/stroke/board-model";
import { toLogical, type BrushSize } from "@/lib/games/aura-flow/stroke/geometry";
import { acceptsPointer, newStrokeId } from "@/lib/games/aura-flow/stroke/input";
import { StrokeRecorder, type RecorderOptions } from "@/lib/games/aura-flow/stroke/recorder";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

import { BoardCanvas } from "./board-canvas";

const copy = defineCopy({
  es: {
    yourWord: "Tu palabra",
    secondsLeft: (seconds: number) => `Quedan ${seconds} segundos`,
    canvas: "Tu lienzo: dibujá con el dedo o el lápiz",
    rotate: "Girá el celular para tener un lienzo más grande.",
    tools: "Herramientas de dibujo",
    color: "Color",
    eraser: "Borrador",
    thickness: "Grosor",
    sizes: ["Fino", "Medio", "Grueso"] as readonly string[],
    undo: "Deshacer",
    confirmClear: "¿Borrar todo?",
    clear: "Limpiar el lienzo",
  },
  en: {
    yourWord: "Your word",
    secondsLeft: (seconds: number) => `${seconds} seconds left`,
    canvas: "Your canvas: draw with your finger or a stylus",
    rotate: "Turn your phone sideways for a bigger canvas.",
    tools: "Drawing tools",
    color: "Color",
    eraser: "Eraser",
    thickness: "Thickness",
    sizes: ["Thin", "Medium", "Thick"],
    undo: "Undo",
    confirmClear: "Clear everything?",
    clear: "Clear the canvas",
  },
});

/**
 * Pad de quien dibuja. Cada punto se pinta en el celular en el mismo evento (sin esperar a
 * la red) y viaja al servidor en lotes cada 33 ms. Usa los eventos coalescidos del puntero
 * para no perder detalle en trazos rápidos y el punto predicho para achicar la latencia
 * visible.
 */

/** Cada cuánto salen los lotes hacia el servidor (30 Hz). */
const FLUSH_MS = 33;

export interface DrawPadProps {
  /** Tablero local de quien dibuja (el de su cliente de sala). */
  model: BoardModel;
  /**
   * Envía un mensaje de trazo; false si no hay conexión (queda en cola). Se usa el de la
   * primera renderización: el cliente de sala no cambia mientras el pad está montado.
   */
  send: RecorderOptions["send"];
  word: string | null;
  secondsLeft: number | null;
  initialColor: number;
  /** Acciones extra en el encabezado (por ejemplo, pasar la palabra). */
  actions?: ReactNode;
}

interface ActivePointer {
  id: number;
  rect: DOMRect;
  strokeId: string;
  meta: StrokeMeta;
}

export function DrawPad({ model, send, word, secondsLeft, initialColor, actions }: DrawPadProps) {
  // El grabador vive lo que dura el pad (un turno de dibujo): toma el `send` inicial.
  const [recorder] = useState(() => new StrokeRecorder({ send, newStrokeId }));
  const [color, setColor] = useState(initialColor);
  const [tool, setTool] = useState<StrokeMeta["tool"]>("pen");
  const [size, setSize] = useState<BrushSize>(2);
  const [confirmClear, setConfirmClear] = useState(false);
  const locale = useLocale();
  const t = copy[locale];
  const active = useRef<ActivePointer | null>(null);
  const penSeenAt = useRef(Number.NEGATIVE_INFINITY);
  const flushTimer = useRef<number | null>(null);

  const stopFlushing = () => {
    if (flushTimer.current !== null) window.clearInterval(flushTimer.current);
    flushTimer.current = null;
  };
  const startFlushing = () => {
    if (flushTimer.current !== null) return;
    flushTimer.current = window.setInterval(() => {
      recorder.flush();
      if (!recorder.drawing && !recorder.hasPending) stopFlushing();
    }, FLUSH_MS);
  };
  useEffect(() => stopFlushing, []);

  const finishStroke = (pointerId: number) => {
    if (active.current?.id !== pointerId) return;
    active.current = null;
    const strokeId = recorder.end();
    if (strokeId) model.endLocal(strokeId);
    if (recorder.hasPending) startFlushing();
  };

  const undo = () => {
    if (recorder.drawing) return;
    if (model.undoLocal()) recorder.undo();
    if (recorder.hasPending) startFlushing();
  };

  const clear = () => {
    if (active.current) finishStroke(active.current.id);
    model.clearLocal();
    recorder.clear();
    if (recorder.hasPending) startFlushing();
    setConfirmClear(false);
  };

  // Ctrl/Cmd + Z en desktop.
  const undoRef = useRef(undo);
  useEffect(() => {
    undoRef.current = undo;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undoRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "pen") penSeenAt.current = event.timeStamp;
    const accepted = acceptsPointer(event, {
      active: active.current !== null,
      penSeenAt: penSeenAt.current,
    });
    if (!accepted) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setConfirmClear(false);
    const rect = event.currentTarget.getBoundingClientRect();
    const meta: StrokeMeta = { tool, color, size };
    const begun = recorder.begin(
      tool,
      color,
      size,
      toLogical(event.clientX, rect.left, rect.width),
      toLogical(event.clientY, rect.top, rect.height),
    );
    active.current = { id: event.pointerId, rect, strokeId: begun.strokeId, meta };
    model.addLocalPoints(begun.strokeId, meta, begun.points);
    // El primer punto sale ya: la TV muestra el inicio del trazo sin esperar al lote.
    recorder.flush();
    startFlushing();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = active.current;
    if (pointer?.id !== event.pointerId) return;
    if (event.pointerType === "pen") penSeenAt.current = event.timeStamp;
    const native = event.nativeEvent;
    const coalesced = native.getCoalescedEvents?.() ?? [];
    const samples = coalesced.length > 0 ? coalesced : [native];
    const { rect } = pointer;
    const points: number[] = [];
    for (const sample of samples) {
      points.push(
        toLogical(sample.clientX, rect.left, rect.width),
        toLogical(sample.clientY, rect.top, rect.height),
      );
    }
    const accepted = recorder.move(points);
    if (accepted.length > 0) model.addLocalPoints(pointer.strokeId, pointer.meta, accepted);
    const predicted = native.getPredictedEvents?.().at(-1);
    model.setPrediction(
      predicted
        ? {
            x: toLogical(predicted.clientX, rect.left, rect.width),
            y: toLogical(predicted.clientY, rect.top, rect.height),
          }
        : null,
    );
  };

  const endFromEvent = (event: ReactPointerEvent<HTMLDivElement>) => finishStroke(event.pointerId);

  return (
    <div className="flex size-full flex-col gap-3 landscape:flex-row">
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <header className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-caption tracking-[0.14em] text-text-secondary uppercase">
              {t.yourWord}
            </p>
            {/* La palabra "carga" con un pulso (también al pasar a otra). */}
            <p
              key={word ?? ""}
              className="animate-word-pulse truncate font-display text-title font-semibold"
              data-testid="pad-word"
            >
              {word ?? "…"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {actions}
            {secondsLeft !== null ? (
              <p
                role="timer"
                className={cn(
                  "font-display text-title font-semibold tabular-nums",
                  secondsLeft <= 10 && "text-danger",
                )}
                aria-label={t.secondsLeft(secondsLeft)}
              >
                {secondsLeft}
              </p>
            ) : null}
          </div>
        </header>

        <div className="[container-type:size] grid min-h-0 flex-1 place-items-center">
          <BoardCanvas
            model={model}
            variant="pad"
            role="img"
            aria-label={t.canvas}
            className={cn(
              "touch-none select-none",
              tool === "eraser" ? "cursor-cell" : "cursor-crosshair",
            )}
            style={{ width: "min(100cqw, 100cqh * 16 / 9)" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endFromEvent}
            onPointerCancel={endFromEvent}
            onLostPointerCapture={endFromEvent}
            onContextMenu={(event) => event.preventDefault()}
          />
        </div>
        <p className="text-center text-caption text-text-secondary landscape:hidden">{t.rotate}</p>
      </div>

      <div
        role="toolbar"
        aria-label={t.tools}
        className="flex shrink-0 flex-col gap-3 landscape:w-52 landscape:justify-center"
      >
        <div
          role="group"
          aria-label={t.color}
          className="grid grid-cols-8 gap-1.5 landscape:grid-cols-4"
        >
          {AURA_PALETTE.map((option, index) => {
            const selected = tool === "pen" && color === index;
            return (
              <button
                key={option.hex}
                type="button"
                aria-label={option.name[locale]}
                aria-pressed={selected}
                onClick={() => {
                  setColor(index);
                  setTool("pen");
                }}
                className={cn(
                  "aspect-square min-h-9 rounded-full transition-transform duration-(--duration-fast)",
                  selected && "scale-110 ring-2 ring-text-primary ring-offset-2 ring-offset-bg",
                )}
                style={{ backgroundColor: option.hex, boxShadow: `0 0 14px ${option.hex}55` }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 landscape:flex-wrap">
          <ToolButton
            label={t.eraser}
            pressed={tool === "eraser"}
            onClick={() => setTool("eraser")}
          >
            <EraserIcon />
          </ToolButton>
          <div role="group" aria-label={t.thickness} className="flex gap-1.5">
            {([1, 2, 3] as const).map((value) => (
              <ToolButton
                key={value}
                label={t.sizes[value - 1] ?? ""}
                pressed={size === value}
                onClick={() => setSize(value)}
              >
                <span
                  className="rounded-full bg-current"
                  style={{ width: 4 + value * 4, height: 4 + value * 4 }}
                />
              </ToolButton>
            ))}
          </div>
          <span className="flex-1 landscape:hidden" />
          <ToolButton label={t.undo} onClick={undo}>
            <UndoIcon />
          </ToolButton>
          {confirmClear ? (
            <button
              type="button"
              onClick={clear}
              className="min-h-11 animate-fade-up rounded-lg bg-danger px-3 text-body font-semibold"
            >
              {t.confirmClear}
            </button>
          ) : (
            <ToolButton label={t.clear} onClick={() => setConfirmClear(true)}>
              <TrashIcon />
            </ToolButton>
          )}
        </div>
      </div>
    </div>
  );
}

function ToolButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "grid size-11 place-items-center rounded-lg border border-white/10 bg-surface-2 text-text-secondary",
        "transition-[background-color,color,transform] duration-(--duration-fast) active:scale-95",
        pressed && "border-brand-violet/60 bg-white/12 text-text-primary",
      )}
    >
      {children}
    </button>
  );
}

const iconProps = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function UndoIcon() {
  return (
    <svg {...iconProps}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>
  );
}

function EraserIcon() {
  return (
    <svg {...iconProps}>
      <path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L11 21" />
      <path d="M22 21H7" />
      <path d="m5 11 9 9" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}
