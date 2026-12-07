import { describe, expect, it } from "vitest";

import { CANVAS_MAX, MAX_POINTS_PER_CHUNK } from "@/lib/games/aura-flow/constants";
import type { ClientMessage, StrokeChunk } from "@/lib/games/aura-flow/protocol";
import { nextRandom } from "@/lib/games/aura-flow/random";
import { BoardModel } from "@/lib/games/aura-flow/stroke/board-model";
import { BoardView } from "@/lib/games/aura-flow/stroke/board-view";
import { decodePoints, encodePoints } from "@/lib/games/aura-flow/stroke/codec";
import { baseWidth, nextWidth, toLogical, toPixel } from "@/lib/games/aura-flow/stroke/geometry";
import { StrokeRecorder } from "@/lib/games/aura-flow/stroke/recorder";
import type { Ctx } from "@/lib/games/aura-flow/stroke/renderer";

// ── Utilidades ──────────────────────────────────────────────────────────────

/** Contexto 2D falso: registra cada operación de dibujo. */
function fakeCtx() {
  const ops: string[] = [];
  const ctx = {
    ops,
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    strokeStyle: "#000",
    fillStyle: "#000",
    shadowBlur: 0,
    shadowColor: "",
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    save: () => ops.push("save"),
    restore: () => ops.push("restore"),
    beginPath: () => ops.push("beginPath"),
    moveTo: () => ops.push("moveTo"),
    lineTo: () => ops.push("lineTo"),
    quadraticCurveTo: () => ops.push("quad"),
    arc: () => ops.push("arc"),
    stroke() {
      ops.push(`stroke:${ctx.globalCompositeOperation}`);
    },
    fill: () => ops.push("fill"),
    clearRect: () => ops.push("clear"),
    createRadialGradient: () => ({ addColorStop: () => undefined }),
  };
  return ctx as typeof ctx & Ctx;
}

const count = (ops: string[], name: string) => ops.filter((op) => op === name).length;

/** Lote con puntos absolutos, codificado como viaja por la red. */
function chunk(strokeId: string, seq: number, points: number[], tool: "pen" | "eraser" = "pen") {
  return { strokeId, seq, tool, color: 1, size: 2, points: encodePoints(points) } as StrokeChunk;
}

/** Bucle de cuadros manual. */
function frames() {
  let queue: ((now: number) => void)[] = [];
  let now = 0;
  return {
    request: (callback: (now: number) => void) => queue.push(callback),
    cancel: () => undefined,
    run(max = 50) {
      let ran = 0;
      while (queue.length > 0 && ran < max) {
        const current = queue;
        queue = [];
        now += 16;
        for (const callback of current) callback(now);
        ran++;
      }
      return ran;
    },
    get pending() {
      return queue.length;
    },
  };
}

// ── Codec ───────────────────────────────────────────────────────────────────

describe("codec de puntos", () => {
  it("ida y vuelta sin pérdida (propiedad con 300 trazos al azar)", () => {
    let seed = 99;
    const random = () => {
      const [value, next] = nextRandom(seed);
      seed = next;
      return value;
    };
    let checked = 0;
    for (let run = 0; run < 300; run++) {
      const length = 1 + Math.floor(random() * 200);
      const points: number[] = [];
      for (let i = 0; i < length * 2; i++) points.push(Math.floor(random() * (CANVAS_MAX + 1)));
      expect(points.length).toBe(length * 2);
      expect(decodePoints(encodePoints(points))).toEqual(points);
      checked += length;
    }
    expect(checked).toBeGreaterThan(10_000);
  });

  it("los deltas de un trazo a mano ocupan menos que los absolutos", () => {
    const points: number[] = [];
    for (let i = 0; i < 64; i++)
      points.push(12_000 + i * 90, 20_000 + Math.round(Math.sin(i) * 400));
    const absolute = JSON.stringify(points).length;
    const encoded = JSON.stringify(encodePoints(points)).length;
    expect(encoded / absolute).toBeLessThan(0.65);
  });

  it("rechaza puntos fuera del lienzo, decimales o impares", () => {
    expect(decodePoints([CANVAS_MAX, 0, 1, 0])).toBeNull();
    expect(decodePoints([0, 0, -1, 0])).toBeNull();
    expect(decodePoints([0.5, 1])).toBeNull();
    expect(decodePoints([1, 2, 3])).toBeNull();
  });
});

// ── Geometría ───────────────────────────────────────────────────────────────

describe("geometría", () => {
  it("convierte pantalla ↔ lienzo lógico recortando los bordes", () => {
    expect(toLogical(50, 0, 100)).toBe(Math.round(CANVAS_MAX / 2));
    expect(toLogical(-20, 0, 100)).toBe(0);
    expect(toLogical(500, 100, 200)).toBe(CANVAS_MAX);
    expect(toPixel(CANVAS_MAX, 800)).toBe(800);
  });

  it("el grosor es relativo al ancho y el borrador es más grueso", () => {
    expect(baseWidth("pen", 2, 2000)).toBeCloseTo(baseWidth("pen", 2, 1000) * 2);
    expect(baseWidth("eraser", 2, 1000)).toBeGreaterThan(baseWidth("pen", 3, 1000));
  });

  it("la velocidad afina el trazo de forma suave y determinista", () => {
    const base = 10;
    const slow = nextWidth(null, 0, base);
    const fast = nextWidth(null, CANVAS_MAX, base);
    expect(slow).toBeGreaterThan(fast);
    const eased = nextWidth(slow, CANVAS_MAX, base);
    expect(eased).toBeLessThan(slow);
    expect(eased).toBeGreaterThan(fast);
    expect(nextWidth(slow, CANVAS_MAX, base)).toBe(eased);
  });
});

// ── Grabador ────────────────────────────────────────────────────────────────

describe("StrokeRecorder", () => {
  function recorder(online = { value: true }) {
    const sent: ClientMessage[] = [];
    let id = 0;
    const rec = new StrokeRecorder({
      send: (message) => {
        if (!online.value) return false;
        sent.push(message);
        return true;
      },
      newStrokeId: () => `s${++id}`,
      minDistance: 10,
    });
    return { rec, sent, online };
  }

  it("agrupa los puntos en lotes con secuencia y cierra el trazo", () => {
    const { rec, sent } = recorder();
    const { strokeId, points } = rec.begin("pen", 3, 2, 100, 100);
    expect(points).toEqual([100, 100]);
    expect(rec.move([200, 100, 205, 100, 300, 100])).toEqual([200, 100, 300, 100]);
    expect(sent).toHaveLength(0);
    rec.flush();
    rec.move([400, 120]);
    rec.end();
    const chunks = sent.filter((m) => m.type === "stroke.chunk");
    expect(chunks.map((m) => m.chunk.seq)).toEqual([0, 1]);
    expect(decodePoints(chunks[0]!.chunk.points)).toEqual([100, 100, 200, 100, 300, 100]);
    expect(decodePoints(chunks[1]!.chunk.points)).toEqual([400, 120]);
    expect(sent.at(-1)).toEqual({ type: "stroke.end", strokeId });
    expect(rec.drawing).toBe(false);
  });

  it("parte los lotes grandes en 256 puntos como máximo", () => {
    const { rec, sent } = recorder();
    rec.begin("pen", 0, 1, 0, 0);
    const many: number[] = [];
    for (let i = 1; i <= 600; i++) many.push(i * 20, 0);
    rec.move(many);
    rec.flush();
    const sizes = sent.map((m) => (m.type === "stroke.chunk" ? m.chunk.points.length / 2 : 0));
    expect(Math.max(...sizes)).toBe(MAX_POINTS_PER_CHUNK);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(601);
  });

  it("sin conexión encola en orden y reenvía al volver", () => {
    const { rec, sent, online } = recorder();
    online.value = false;
    rec.begin("pen", 0, 1, 0, 0);
    rec.move([100, 0]);
    rec.end();
    rec.undo();
    expect(sent).toHaveLength(0);
    expect(rec.hasPending).toBe(true);
    online.value = true;
    rec.flush();
    expect(sent.map((m) => m.type)).toEqual(["stroke.chunk", "stroke.end", "stroke.undo"]);
    expect(rec.hasPending).toBe(false);
  });
});

// ── Modelo ──────────────────────────────────────────────────────────────────

describe("BoardModel", () => {
  it("aplica lotes retransmitidos, ignora duplicados y cierra trazos", () => {
    const model = new BoardModel();
    const events: string[] = [];
    model.subscribe((event) => events.push(event.type));
    model.applyChunk(chunk("a", 0, [10, 10, 20, 20]));
    model.applyChunk(chunk("a", 0, [10, 10, 20, 20]));
    model.applyChunk(chunk("a", 1, [30, 30]));
    model.applyEnd("a");
    model.applyEnd("a");
    expect(model.strokes[0]!.points).toEqual([10, 10, 20, 20, 30, 30]);
    expect(model.strokes[0]!.ended).toBe(true);
    expect(events).toEqual(["points", "points", "ended"]);
    expect(model.pointCount).toBe(3);
  });

  it("un checkpoint reemplaza todo y los lotes siguientes se suman", () => {
    const model = new BoardModel();
    model.applyChunk(chunk("viejo", 0, [1, 1]));
    model.applyCheckpoint("sync", [
      {
        strokeId: "a",
        tool: "pen",
        color: 0,
        size: 1,
        points: encodePoints([5, 5, 6, 6]),
        ended: false,
      },
    ]);
    model.applyChunk(chunk("a", 3, [7, 7]));
    expect(model.strokes.map((s) => s.id)).toEqual(["a"]);
    expect(model.strokes[0]!.points).toEqual([5, 5, 6, 6, 7, 7]);
  });

  it("quien dibuja ignora sus propios undo/clear y los sync con trazos en vuelo", () => {
    const model = new BoardModel();
    model.setOwner(true);
    model.addLocalPoints("a", { tool: "pen", color: 0, size: 1 }, [1, 1, 2, 2]);
    model.applyCheckpoint("sync", []);
    model.applyCheckpoint("undo", []);
    model.applyCheckpoint("clear", []);
    expect(model.strokes).toHaveLength(1);
    model.applyCheckpoint("reset", []);
    expect(model.strokes).toHaveLength(0);
    // Sin trazos propios (por ejemplo, tras reconectar), el sync sí se aplica.
    model.applyCheckpoint("sync", [
      { strokeId: "b", tool: "pen", color: 0, size: 1, points: [3, 3], ended: true },
    ]);
    expect(model.strokes.map((s) => s.id)).toEqual(["b"]);
  });

  it("undo y clear locales", () => {
    const model = new BoardModel();
    const meta = { tool: "pen", color: 0, size: 1 } as const;
    model.addLocalPoints("a", meta, [1, 1]);
    model.addLocalPoints("b", meta, [2, 2]);
    expect(model.undoLocal()).toBe(true);
    expect(model.strokes.map((s) => s.id)).toEqual(["a"]);
    model.clearLocal();
    expect(model.strokes).toHaveLength(0);
    expect(model.undoLocal()).toBe(false);
  });
});

// ── Vista (renderer + capas + bucle) ────────────────────────────────────────

describe("BoardView", () => {
  function setup(interpolate: boolean) {
    const model = new BoardModel();
    const ink = fakeCtx();
    const live = fakeCtx();
    const fx = fakeCtx();
    const loop = frames();
    const stats: { strokes: number; points: number }[] = [];
    const view = new BoardView(
      model,
      { ink, live, fx },
      {
        interpolate,
        glow: true,
        fx: "full",
        requestFrame: loop.request,
        cancelFrame: loop.cancel,
        onRender: (s) => stats.push(s),
      },
    );
    view.resize(1600, 900);
    return { model, ink, live, fx, loop, stats, view };
  }

  const line = (n: number, from = 0) =>
    Array.from({ length: n }, (_, i) => [1000 + (from + i) * 300, 2000]).flat();

  it("pinta cada segmento una sola vez (incremental)", () => {
    const { model, ink, loop } = setup(false);
    model.applyChunk(chunk("a", 0, line(5)));
    loop.run();
    expect(count(ink.ops, "quad")).toBe(3); // n − 2 segmentos curvos
    model.applyChunk(chunk("a", 1, line(3, 5)));
    loop.run();
    expect(count(ink.ops, "quad")).toBe(6);
    model.applyEnd("a");
    loop.run();
    expect(count(ink.ops, "lineTo")).toBe(1); // la punta final, una vez
    expect(count(ink.ops, "quad")).toBe(6);
  });

  it("interpola: un lote se revela a lo largo de varios cuadros", () => {
    const { model, loop, stats } = setup(true);
    model.applyChunk(chunk("a", 0, line(16)));
    const ran = loop.run();
    const shown = stats.map((s) => s.points);
    expect(ran).toBeGreaterThan(2);
    expect(shown[0]).toBeLessThan(16);
    expect(shown.at(-1)).toBe(16);
    expect([...shown].sort((a, b) => a - b)).toEqual(shown);
  });

  it("al terminar un trazo hay destello en la capa de efectos y el bucle se detiene", () => {
    const { model, fx, loop } = setup(false);
    model.applyChunk(chunk("a", 0, line(4)));
    model.applyEnd("a");
    loop.run(200);
    expect(fx.ops).toContain("arc");
    expect(loop.pending).toBe(0);
  });

  it("el borrador borra la tinta con destination-out", () => {
    const { model, ink, loop } = setup(false);
    model.applyChunk(chunk("e", 0, line(4), "eraser"));
    loop.run();
    expect(ink.ops).toContain("stroke:destination-out");
  });

  it("undo, clear y checkpoint repintan la tinta desde cero", () => {
    const { model, ink, loop, stats } = setup(false);
    const meta = { tool: "pen", color: 0, size: 2 } as const;
    model.addLocalPoints("a", meta, line(4));
    model.endLocal("a");
    model.addLocalPoints("b", meta, line(4, 10));
    loop.run();
    const clearsBefore = count(ink.ops, "clear");
    model.undoLocal();
    expect(count(ink.ops, "clear")).toBe(clearsBefore + 1);
    expect(stats.at(-1)).toEqual({ strokes: 1, points: 4 });
    model.clearLocal();
    expect(stats.at(-1)).toEqual({ strokes: 0, points: 0 });
  });

  it("tras dispose no pinta más ni deja cuadros pendientes", () => {
    const { model, ink, loop, view } = setup(true);
    view.dispose();
    const before = ink.ops.length;
    model.applyChunk(chunk("a", 0, line(8)));
    loop.run();
    expect(ink.ops.length).toBe(before);
  });
});
