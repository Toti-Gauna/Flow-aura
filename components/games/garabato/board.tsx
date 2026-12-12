"use client";

import { Eraser, Trash2, Undo2 } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import type { BoardEvent, GarabatoClient } from "@/lib/games/garabato/client";
import {
  COLORS,
  GRID,
  MAX_POINTS_PER_MESSAGE,
  SIZES,
  type StrokeMessage,
} from "@/lib/games/garabato/protocol";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

const copy = defineCopy({
  es: {
    board: "Pizarra",
    canvas: "Tu pizarra: dibujá con el dedo, el lápiz o el mouse",
    tools: "Herramientas de dibujo",
    color: (n: number) => `Color ${n}`,
    eraser: "Goma",
    size: ["Trazo fino", "Trazo medio", "Trazo grueso", "Trazo muy grueso"] as readonly string[],
    undo: "Deshacer",
    clear: "Borrar todo",
  },
  en: {
    board: "Board",
    canvas: "Your board: draw with a finger, a stylus or the mouse",
    tools: "Drawing tools",
    color: (n: number) => `Color ${n}`,
    eraser: "Eraser",
    size: ["Thin stroke", "Medium stroke", "Thick stroke", "Very thick stroke"],
    undo: "Undo",
    clear: "Clear all",
  },
});

/** Color del papel: el primer color de la paleta, así "pintar de blanco" borra. */
const PAPER = COLORS[0];
const ERASER = 0;
/** Cada cuánto viaja lo dibujado (ms): fluido para quien mira, lejos del tope del servidor. */
const FLUSH_MS = 40;
/** Distancia mínima entre puntos, en unidades de la grilla. */
const MIN_STEP = 18;

function paint(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  stroke: StrokeMessage,
  from: readonly [number, number] | null,
) {
  const { points } = stroke;
  const x = (index: number) => ((points[index] ?? 0) / GRID) * width;
  const y = (index: number) => ((points[index + 1] ?? 0) / GRID) * height;
  const size = Math.max(1.5, ((SIZES[stroke.size] ?? SIZES[1]) / 1000) * width);
  const color = COLORS[stroke.color] ?? COLORS[1];
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = size;
  context.strokeStyle = color;
  context.fillStyle = color;
  if (!from && points.length === 2) {
    context.beginPath();
    context.arc(x(0), y(0), size / 2, 0, Math.PI * 2);
    context.fill();
    return;
  }
  context.beginPath();
  let start = 0;
  if (from) context.moveTo((from[0] / GRID) * width, (from[1] / GRID) * height);
  else {
    context.moveTo(x(0), y(0));
    start = 2;
  }
  for (let index = start; index < points.length; index += 2) context.lineTo(x(index), y(index));
  context.stroke();
}

export interface BoardProps {
  client: GarabatoClient;
  /** Puedo dibujar (es mi turno y estamos dibujando). */
  drawing: boolean;
  className?: string;
}

/**
 * La pizarra (4:3). Pinta de a tramos lo que llega del cliente; si `drawing`, además toma el
 * puntero y manda lo dibujado en tandas cortas.
 */
export function Board({ client, drawing, className }: BoardProps) {
  const t = copy[useLocale()];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState(1);
  const [size, setSize] = useState(1);
  const tool = useRef({ color, size });
  useEffect(() => {
    tool.current = { color, size };
  }, [color, size]);

  // Pintado: tramos nuevos al vuelo; repintado completo al deshacer, limpiar o cambiar de tamaño.
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const repaint = () => {
      context.fillStyle = PAPER;
      context.fillRect(0, 0, canvas.width, canvas.height);
      for (const stroke of client.strokes())
        paint(context, canvas.width, canvas.height, stroke, null);
    };
    const fit = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (width === 0 || (canvas.width === width && canvas.height === height)) return;
      canvas.width = width;
      canvas.height = height;
      repaint();
    };
    fit();
    repaint();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    const off = client.onBoard((event: BoardEvent) => {
      if (event.kind === "reset") repaint();
      else paint(context, canvas.width, canvas.height, event.stroke, event.from);
    });
    return () => {
      observer.disconnect();
      off();
    };
  }, [client]);

  // Entrada: un trazo por puntero, mandado en tandas.
  const active = useRef<{
    pointer: number;
    id: number;
    pending: number[];
    last: [number, number];
  } | null>(null);
  const nextId = useRef(1);
  const flush = () => {
    const current = active.current;
    if (!current || current.pending.length === 0) return;
    const { color: c, size: s } = tool.current;
    while (current.pending.length > 0) {
      const points = current.pending.splice(0, MAX_POINTS_PER_MESSAGE * 2);
      client.stroke({ id: current.id, color: c, size: s, points });
    }
  };
  useEffect(() => {
    if (!drawing) {
      active.current = null;
      return;
    }
    const timer = setInterval(flush, FLUSH_MS);
    return () => clearInterval(timer);
    // `flush` solo lee refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing, client]);

  const locate = (event: ReactPointerEvent<HTMLCanvasElement>): [number, number] => {
    const box = event.currentTarget.getBoundingClientRect();
    const clamp = (value: number) => Math.max(0, Math.min(GRID, Math.round(value * GRID)));
    return [
      clamp((event.clientX - box.left) / box.width),
      clamp((event.clientY - box.top) / box.height),
    ];
  };
  const down = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawing || active.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = locate(event);
    active.current = {
      pointer: event.pointerId,
      id: nextId.current++,
      pending: [...point],
      last: point,
    };
    flush();
  };
  const move = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const current = active.current;
    if (!current || current.pointer !== event.pointerId) return;
    const events = event.nativeEvent.getCoalescedEvents?.() ?? [];
    const samples = events.length > 0 ? events : [event.nativeEvent];
    const box = event.currentTarget.getBoundingClientRect();
    for (const sample of samples) {
      const x = Math.max(
        0,
        Math.min(GRID, Math.round(((sample.clientX - box.left) / box.width) * GRID)),
      );
      const y = Math.max(
        0,
        Math.min(GRID, Math.round(((sample.clientY - box.top) / box.height) * GRID)),
      );
      if (Math.hypot(x - current.last[0], y - current.last[1]) < MIN_STEP) continue;
      current.pending.push(x, y);
      current.last = [x, y];
    }
  };
  const up = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (active.current?.pointer !== event.pointerId) return;
    flush();
    active.current = null;
  };

  return (
    <div className={cn("flex min-h-0 flex-col gap-3", className)}>
      <div className="relative mx-auto aspect-[4/3] max-h-full w-full max-w-[calc((100dvh-15rem)*4/3)] overflow-hidden rounded-2xl ring-1 ring-white/15">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={drawing ? t.canvas : t.board}
          data-testid="garabato-board"
          data-drawing={drawing || undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          className={cn("block size-full", drawing && "cursor-crosshair touch-none")}
          style={{ backgroundColor: PAPER }}
        />
      </div>
      {drawing ? (
        <div
          role="toolbar"
          aria-label={t.tools}
          className="glass-subtle mx-auto flex max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl px-3 py-2"
        >
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {COLORS.map((value, index) =>
              index === ERASER ? null : (
                <button
                  key={value}
                  type="button"
                  aria-label={t.color(index)}
                  aria-pressed={color === index}
                  onClick={() => setColor(index)}
                  className={cn(
                    "size-8 rounded-full ring-1 ring-white/25 transition-transform duration-(--duration-fast) ease-(--ease-spring)",
                    color === index && "scale-110 ring-2 ring-white",
                  )}
                  style={{ backgroundColor: value }}
                />
              ),
            )}
            <ToolButton
              label={t.eraser}
              pressed={color === ERASER}
              onClick={() => setColor(ERASER)}
            >
              <Eraser aria-hidden className="size-5" />
            </ToolButton>
          </div>
          <div className="flex items-center gap-1.5">
            {SIZES.map((value, index) => (
              <ToolButton
                key={value}
                label={t.size[index] ?? ""}
                pressed={size === index}
                onClick={() => setSize(index)}
              >
                <span
                  aria-hidden
                  className="rounded-full bg-current"
                  style={{ width: 4 + index * 5, height: 4 + index * 5 }}
                />
              </ToolButton>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <ToolButton label={t.undo} onClick={() => client.send({ t: "undo" })}>
              <Undo2 aria-hidden className="size-5" />
            </ToolButton>
            <ToolButton label={t.clear} onClick={() => client.send({ t: "clear" })}>
              <Trash2 aria-hidden className="size-5" />
            </ToolButton>
          </div>
        </div>
      ) : null}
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
  onClick(): void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "grid size-10 place-items-center rounded-full text-text-secondary transition-[background-color,color,transform] duration-(--duration-fast) ease-(--ease-spring) hover:bg-white/10 hover:text-text-primary active:scale-90",
        pressed && "bg-white/16 text-text-primary ring-1 ring-white/30",
      )}
    >
      {children}
    </button>
  );
}
