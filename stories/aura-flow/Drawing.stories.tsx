import { useEffect, useState } from "react";

import { BoardCanvas } from "@/components/games/aura-flow/board-canvas";
import { DrawPad } from "@/components/games/aura-flow/draw-pad";
import { DrawingPreview, Timelapse } from "@/components/games/aura-flow/drawing-views";
import { WordMask } from "@/components/games/aura-flow/word-mask";
import { CANVAS_MAX } from "@/lib/games/aura-flow/constants";
import type { ClientMessage, Stroke } from "@/lib/games/aura-flow/protocol";
import { BoardModel } from "@/lib/games/aura-flow/stroke/board-model";
import { encodePoints } from "@/lib/games/aura-flow/stroke/codec";

import preview from "../../.storybook/preview";

const meta = preview.meta({
  title: "Aura Flow/Dibujo",
});

export default meta;

const at = (x: number, y: number) => [Math.round(x * CANVAS_MAX), Math.round(y * CANVAS_MAX)];

/** Una casita con sol y pasto, en coordenadas 0…1 del lienzo. */
function demoStrokes(): Stroke[] {
  const path = (points: [number, number][]) => points.flatMap(([x, y]) => at(x, y));
  const sun = Array.from({ length: 25 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2;
    return [0.86 + 0.06 * Math.cos(angle), 0.2 + 0.1 * Math.sin(angle)] as [number, number];
  });
  const grass = Array.from(
    { length: 21 },
    (_, i) => [0.05 + i * 0.045, i % 2 ? 0.88 : 0.95] as [number, number],
  );
  const stroke = (
    id: string,
    color: number,
    size: 1 | 2 | 3,
    points: number[],
    tool: "pen" | "eraser" = "pen",
  ): Stroke => ({ strokeId: id, tool, color, size, points: encodePoints(points), ended: true });
  return [
    stroke(
      "casa",
      0,
      2,
      path([
        [0.3, 0.85],
        [0.3, 0.45],
        [0.5, 0.2],
        [0.7, 0.45],
        [0.7, 0.85],
        [0.3, 0.85],
      ]),
    ),
    stroke("sol", 4, 3, path(sun)),
    stroke(
      "puerta",
      2,
      2,
      path([
        [0.44, 0.85],
        [0.44, 0.62],
        [0.56, 0.62],
        [0.56, 0.85],
      ]),
    ),
    stroke("pasto", 3, 1, path(grass)),
    stroke(
      "borrado",
      0,
      2,
      path([
        [0.62, 0.3],
        [0.62, 0.9],
      ]),
      "eraser",
    ),
  ];
}

function useDemoModel(): BoardModel {
  const [model] = useState(() => {
    const board = new BoardModel();
    board.applyCheckpoint("sync", demoStrokes());
    return board;
  });
  return model;
}

function StaticBoard({ variant }: { variant: "board" | "preview" }) {
  const model = useDemoModel();
  return (
    <div className={variant === "board" ? "w-[56rem]" : "w-[22rem]"}>
      <BoardCanvas model={model} variant={variant} role="img" aria-label="Pizarra de ejemplo" />
    </div>
  );
}

export const Pizarra = meta.story({ render: () => <StaticBoard variant="board" /> });

export const VistaPreviaCelular = meta.story({
  globals: { viewport: { value: "mobile" } },
  render: () => <StaticBoard variant="preview" />,
});

/** La TV recibiendo un trazo en lotes de 33 ms: la interpolación lo hace avanzar continuo. */
function LiveReplay() {
  const [model] = useState(() => new BoardModel());
  useEffect(() => {
    let seq = 0;
    let step = 0;
    const id = window.setInterval(() => {
      if (step === 0) model.reset();
      const points: number[] = [];
      for (let i = 0; i < 4; i++, step++) {
        const t = step / 120;
        points.push(...at(0.1 + 0.8 * t, 0.5 + 0.3 * Math.sin(t * Math.PI * 4)));
      }
      model.applyChunk({
        strokeId: "onda",
        seq: seq++,
        tool: "pen",
        color: 1,
        size: 2,
        points: encodePoints(points),
      });
      if (step >= 120) {
        model.applyEnd("onda");
        step = 0;
        seq = 0;
      }
    }, 33);
    return () => window.clearInterval(id);
  }, [model]);
  return (
    <div className="w-[56rem]">
      <BoardCanvas model={model} variant="board" role="img" aria-label="Trazo en vivo" />
    </div>
  );
}

export const TrazoEnVivo = meta.story({ render: () => <LiveReplay /> });

/**
 * El pad de quien dibuja junto a una pizarra que recibe sus mensajes, como haría la TV a
 * través del servidor (deshacer y limpiar llegan como checkpoint).
 */
function PadWithMirror() {
  const [pad] = useState(() => new BoardModel());
  const [tv] = useState(() => new BoardModel());
  const snapshot = (): Stroke[] =>
    pad.strokes.map((stroke) => ({
      strokeId: stroke.id,
      tool: stroke.tool,
      color: stroke.color,
      size: stroke.size,
      points: encodePoints(stroke.points),
      ended: stroke.ended,
    }));
  const send = (message: ClientMessage) => {
    if (message.type === "stroke.chunk") tv.applyChunk(message.chunk);
    else if (message.type === "stroke.end") tv.applyEnd(message.strokeId);
    else if (message.type === "stroke.undo") tv.applyCheckpoint("undo", snapshot());
    else if (message.type === "board.clear") tv.applyCheckpoint("clear", []);
    return true;
  };
  return (
    <div className="flex h-[40rem] w-[90rem] gap-8">
      <div className="h-full w-[26rem] rounded-2xl border border-white/10 p-3">
        <DrawPad model={pad} send={send} word="ñoquis" secondsLeft={42} initialColor={0} />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-4">
        <WordMask text="______" size="xl" />
        <BoardCanvas model={tv} variant="board" role="img" aria-label="Pizarra espejo" />
      </div>
    </div>
  );
}

export const PadDeDibujo = meta.story({ render: () => <PadWithMirror /> });

export const MascaraDePalabra = meta.story({
  render: () => (
    <div className="flex flex-col gap-6">
      <WordMask text="________" />
      <WordMask text="__e___ ____a" />
      <WordMask text="____ __ ____" size="xl" />
    </div>
  ),
});

export const Timelapse_ = meta.story({
  name: "Timelapse",
  render: () => (
    <div className="w-[48rem]">
      <Timelapse strokes={demoStrokes()} durationMs={4000} />
    </div>
  ),
});

export const MiniaturaDeGaleria = meta.story({
  render: () => (
    <div className="w-64">
      <DrawingPreview strokes={demoStrokes()} />
    </div>
  ),
});
