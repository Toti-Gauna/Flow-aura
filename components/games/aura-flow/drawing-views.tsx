"use client";

import { useEffect, useState, type ComponentProps } from "react";

import type { Stroke } from "@/lib/games/aura-flow/protocol";
import { BoardModel } from "@/lib/games/aura-flow/stroke/board-model";
import { decodePoints } from "@/lib/games/aura-flow/stroke/codec";

import { BoardCanvas, type BoardCanvasVariant } from "./board-canvas";
import { useReducedMotion } from "./use-aura-flow";

/** Dibujos guardados: vista fija y timelapse (se vuelve a trazar de principio a fin). */

type CanvasProps = Omit<ComponentProps<typeof BoardCanvas>, "model" | "variant"> & {
  strokes: readonly Stroke[];
  variant?: BoardCanvasVariant;
};

export function DrawingPreview({ strokes, variant = "preview", ...rest }: CanvasProps) {
  const [model] = useState(() => new BoardModel());
  useEffect(() => model.applyCheckpoint("sync", strokes), [model, strokes]);
  return <BoardCanvas model={model} variant={variant} {...rest} />;
}

/** Puntos por cuadro para que cualquier dibujo dure ~`durationMs`. */
function plan(strokes: readonly Stroke[]) {
  const decoded = strokes.flatMap((stroke) => {
    const points = decodePoints(stroke.points);
    return points ? [{ stroke, points }] : [];
  });
  const total = decoded.reduce((sum, item) => sum + item.points.length / 2, 0);
  return { decoded, total };
}

/**
 * Timelapse: vuelve a trazar el dibujo en `durationMs`, espera `holdMs` y (si `loop`)
 * empieza de nuevo. Con movimiento reducido muestra el dibujo terminado.
 */
export function Timelapse({
  strokes,
  durationMs = 6000,
  holdMs = 2500,
  loop = true,
  variant = "board",
  ...rest
}: CanvasProps & { durationMs?: number; holdMs?: number; loop?: boolean }) {
  const [model] = useState(() => new BoardModel());
  const reducedMotion = useReducedMotion();
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (reducedMotion) {
      model.applyCheckpoint("sync", strokes);
      return;
    }
    const { decoded, total } = plan(strokes);
    let frame = 0;
    let timer = 0;
    let start = 0;
    let strokeIndex = 0;
    let pointIndex = 0;
    let shown = 0;

    const restart = () => {
      model.reset();
      setDone(false);
      strokeIndex = 0;
      pointIndex = 0;
      shown = 0;
      start = performance.now();
      frame = requestAnimationFrame(step);
    };

    const step = (now: number) => {
      const target = Math.min(total, Math.ceil(((now - start) / durationMs) * total));
      while (shown < target && strokeIndex < decoded.length) {
        const { stroke, points } = decoded[strokeIndex]!;
        const available = points.length / 2 - pointIndex;
        const take = Math.min(available, target - shown);
        model.addLocalPoints(
          stroke.strokeId,
          stroke,
          points.slice(pointIndex * 2, (pointIndex + take) * 2),
        );
        pointIndex += take;
        shown += take;
        if (pointIndex * 2 >= points.length) {
          model.endLocal(stroke.strokeId);
          strokeIndex++;
          pointIndex = 0;
        }
      }
      if (shown < total) {
        frame = requestAnimationFrame(step);
      } else {
        setDone(true);
        if (loop) timer = window.setTimeout(restart, holdMs);
      }
    };

    restart();
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [model, strokes, durationMs, holdMs, loop, reducedMotion]);

  return (
    <BoardCanvas
      model={model}
      variant={variant}
      data-timelapse={done || reducedMotion ? "done" : "playing"}
      {...rest}
    />
  );
}
