"use client";

import { useEffect, useRef, type ComponentProps } from "react";

import type { Capability } from "@/lib/device";
import type { BoardModel } from "@/lib/games/aura-flow/stroke/board-model";
import { BoardView } from "@/lib/games/aura-flow/stroke/board-view";
import type { FxLevel } from "@/lib/games/aura-flow/stroke/fx";
import { cn } from "@/lib/utils/cn";

import { useReducedMotion } from "./use-aura-flow";
import { useBoardCapability } from "./use-capability";

/**
 * Pizarra 16:9 con tres canvas apilados: tinta (lo ya trazado), vivo (la punta de los trazos
 * en curso) y efectos. La TV interpola los lotes que llegan de la red; el pad de quien dibuja
 * pinta sus propios puntos sin demora.
 *
 * Expone `data-strokes` y `data-points` (lo que se ve en pantalla) para tests y diagnóstico.
 */

export type BoardCanvasVariant = "board" | "preview" | "pad";

export interface BoardCanvasProps extends Omit<ComponentProps<"div">, "ref"> {
  model: BoardModel;
  variant: BoardCanvasVariant;
}

/** Densidad máxima de píxeles por tier: más allá no se nota y cuesta memoria. */
const DPR_CAP: Record<Capability, number> = { ultra: 2, high: 2, balanced: 1.5, lite: 1 };
/** Ancho máximo en píxeles de cada capa (tres capas 4K pesan demasiado en una TV). */
const MAX_PIXEL_WIDTH = 2560;
const FX_LEVEL: Record<Capability, FxLevel> = {
  ultra: "full",
  high: "full",
  balanced: "reduced",
  lite: "off",
};

export function fxLevelFor(
  variant: BoardCanvasVariant,
  capability: Capability,
  reducedMotion: boolean,
): FxLevel {
  if (reducedMotion) return "off";
  const level = FX_LEVEL[capability];
  // En el celular los efectos son un detalle: nunca la versión completa.
  return variant === "board" || level === "off" ? level : "reduced";
}

export function BoardCanvas({ model, variant, className, children, ...rest }: BoardCanvasProps) {
  const capability = useBoardCapability();
  const reducedMotion = useReducedMotion();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inkRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvases = [inkRef.current, liveRef.current, fxRef.current].filter(
      (canvas): canvas is HTMLCanvasElement => canvas !== null,
    );
    const ink = inkRef.current?.getContext("2d");
    // Sin canvas 2D (entornos sin gráficos) no hay nada que pintar.
    if (!wrapper || !ink) return;
    const fx = fxLevelFor(variant, capability, reducedMotion);
    const view = new BoardView(
      model,
      {
        ink,
        live: liveRef.current?.getContext("2d") ?? null,
        fx: fx === "off" ? null : (fxRef.current?.getContext("2d") ?? null),
      },
      {
        interpolate: variant !== "pad",
        glow: capability !== "lite",
        fx,
        onRender: ({ strokes, points }) => {
          wrapper.dataset.strokes = String(strokes);
          wrapper.dataset.points = String(points);
        },
      },
    );

    let width = 0;
    let height = 0;
    const fit = () => {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const scale = Math.min(
        window.devicePixelRatio || 1,
        DPR_CAP[capability],
        MAX_PIXEL_WIDTH / rect.width,
      );
      const nextWidth = Math.round(rect.width * scale);
      const nextHeight = Math.round(rect.height * scale);
      if (nextWidth === width && nextHeight === height) return;
      width = nextWidth;
      height = nextHeight;
      for (const canvas of canvases) {
        canvas.width = width;
        canvas.height = height;
      }
      view.resize(width, height);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(wrapper);
    return () => {
      observer.disconnect();
      view.dispose();
    };
  }, [model, variant, capability, reducedMotion]);

  return (
    <div
      ref={wrapperRef}
      data-board-canvas={variant}
      data-tier={capability}
      className={cn(
        "relative aspect-video overflow-hidden rounded-xl border border-white/8 bg-[#0a0a12]",
        "bg-[radial-gradient(circle,rgb(255_255_255/0.05)_1px,transparent_1px)] bg-size-[2.5%_4.444%]",
        "shadow-[inset_0_0_80px_rgb(123_92_255/0.08)]",
        className,
      )}
      {...rest}
    >
      <canvas ref={inkRef} aria-hidden className="absolute inset-0 size-full" />
      <canvas ref={liveRef} aria-hidden className="absolute inset-0 size-full" />
      <canvas ref={fxRef} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
      {children}
    </div>
  );
}
