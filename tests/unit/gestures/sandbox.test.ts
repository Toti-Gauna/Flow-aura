import { describe, expect, it } from "vitest";

import type { Point, Pose } from "@/lib/gestures";
import {
  AuraField,
  BubbleField,
  coverPoint,
  frequency,
  noteFor,
  noteName,
  PaintBoard,
  PENTATONIC,
  seeded,
  toScreenHands,
  voiceGain,
  type ScreenHand,
} from "@/lib/gestures/sandbox";

/** Una mano ya en la pantalla, con todos los puntos en `at` (alcanza para los juegos). */
function screenHand(at: Point, pose: Pose = "open", pinch: Point = at): ScreenHand {
  return {
    points: Array.from({ length: 21 }, () => ({ ...at })),
    pose,
    palm: at,
    pinch,
    size: 80,
  };
}

describe("sandbox: la mano en la pantalla", () => {
  it("lleva la imagen a la pantalla espejada y como object-fit: cover", () => {
    // Pantalla 4:3 e imagen 4:3: el centro queda en el centro y la derecha va a la izquierda.
    expect(coverPoint({ x: 0.5, y: 0.5 }, 4 / 3, 800, 600)).toEqual({ x: 400, y: 300 });
    expect(coverPoint({ x: 1, y: 0 }, 4 / 3, 800, 600)).toEqual({ x: 0, y: 0 });
    // Pantalla más ancha que la imagen: se recorta arriba y abajo.
    const wide = coverPoint({ x: 0.5, y: 0 }, 4 / 3, 1600, 600);
    expect(wide.x).toBe(800);
    expect(wide.y).toBeLessThan(0);
  });

  it("convierte las manos del cuadro con su pose y su pinza", () => {
    const hand = Array.from({ length: 21 }, (_, i) => ({ x: 0.5, y: 0.3 + i * 0.01 }));
    const [first] = toScreenHands([hand, hand.slice(0, 5)], 1, 100, 100);
    expect(first?.points).toHaveLength(21);
    expect(first?.pinch.y).toBeCloseTo((0.34 + 0.38) * 50, 5);
    expect(toScreenHands([hand.slice(0, 5)], 1, 100, 100)).toEqual([]);
  });

  it("el generador con semilla se repite", () => {
    const a = seeded(3);
    const b = seeded(3);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe("sandbox: pintar", () => {
  it("la pinza pinta, soltarla levanta el pincel", () => {
    const board = new PaintBoard();
    board.color = "#00ddb3";
    for (let i = 0; i < 10; i++) {
      board.update([screenHand({ x: 100 + i * 10, y: 100 }, "pinch")], i * 33, 1000);
    }
    board.update([screenHand({ x: 300, y: 100 }, "open")], 400, 1000);
    board.update([screenHand({ x: 300, y: 200 }, "pinch")], 433, 1000);
    expect(board.strokes).toHaveLength(2);
    expect(board.strokes[0]?.points).toHaveLength(10);
    expect(board.strokes[0]?.color).toBe("#00ddb3");
  });

  it("el arcoíris cambia de color de a tramos", () => {
    const board = new PaintBoard();
    for (let i = 0; i < 80; i++) {
      board.update([screenHand({ x: 10 + i * 5, y: 100 }, "pinch")], i * 40, 1000);
    }
    expect(board.strokes.length).toBeGreaterThan(2);
    expect(new Set(board.strokes.map((stroke) => stroke.color)).size).toBeGreaterThan(1);
  });

  it("aplaudir borra todo", () => {
    const board = new PaintBoard();
    board.update([screenHand({ x: 100, y: 100 }, "pinch")], 0, 1000);
    expect(board.pointCount).toBe(1);
    board.update([screenHand({ x: 200, y: 300 }), screenHand({ x: 800, y: 300 })], 100, 1000);
    const result = board.update(
      [screenHand({ x: 480, y: 300 }), screenHand({ x: 520, y: 300 })],
      400,
      1000,
    );
    expect(result).toBe("clear");
    expect(board.pointCount).toBe(0);
    // Juntarlas despacio no es un aplauso.
    board.update([screenHand({ x: 100, y: 100 }, "pinch")], 2000, 1000);
    board.update([screenHand({ x: 200, y: 300 }), screenHand({ x: 800, y: 300 })], 3000, 1000);
    expect(
      board.update([screenHand({ x: 480, y: 300 }), screenHand({ x: 520, y: 300 })], 5000, 1000),
    ).toBeNull();
  });
});

describe("sandbox: burbujas", () => {
  it("suben solas y se revientan con la punta de un dedo, con combo", () => {
    const field = new BubbleField(800, 600, 1);
    for (let i = 0; i < 120; i++) field.step(1 / 30, i * 33, []);
    expect(field.bubbles.length).toBeGreaterThan(2);
    const targets = field.bubbles.slice(0, 2);
    const pops = targets.flatMap((bubble, i) =>
      field.step(0, 4000 + i * 200, [screenHand({ x: bubble.x, y: bubble.y })]),
    );
    expect(pops.length).toBeGreaterThanOrEqual(2);
    expect(field.combo).toBeGreaterThanOrEqual(2);
    expect(field.score).toBeGreaterThanOrEqual(3);
  });

  it("las que se escapan por arriba desaparecen", () => {
    const field = new BubbleField(400, 300, 2);
    for (let i = 0; i < 600; i++) field.step(1 / 30, i * 33, []);
    expect(field.bubbles.every((bubble) => bubble.y > -bubble.r)).toBe(true);
    expect(field.score).toBe(0);
  });
});

describe("sandbox: aura", () => {
  it("la mano abierta aparta las partículas y la pinza las atrae", () => {
    const center = { x: 400, y: 300 };
    const near = (field: AuraField, radius = 80) =>
      field.particles.filter((p) => Math.hypot(p.x - center.x, p.y - center.y) < radius).length;
    const open = new AuraField(800, 600, 400, 5);
    const before = near(open);
    for (let i = 0; i < 60; i++) open.step(1 / 30, i * 33, [screenHand(center, "open")]);
    expect(near(open)).toBeLessThan(before);
    // La pinza las junta en un remolino alrededor de la mano.
    const pinch = new AuraField(800, 600, 400, 5);
    const around = near(pinch, 160);
    for (let i = 0; i < 90; i++) pinch.step(1 / 30, i * 33, [screenHand(center, "pinch")]);
    expect(near(pinch, 160)).toBeGreaterThan(around * 1.5);
  });
});

describe("sandbox: sonido", () => {
  it("más alto, más agudo, en la escala pentatónica", () => {
    expect(noteFor(0)).toBe(PENTATONIC[PENTATONIC.length - 1]);
    expect(noteFor(1)).toBe(0);
    expect(noteFor(0.5)).toBeGreaterThan(noteFor(0.9));
    expect(frequency(0)).toBe(220);
    expect(frequency(12)).toBeCloseTo(440, 5);
    expect(noteName(0)).toBe("La3");
    expect(noteName(3)).toBe("Do4");
    expect(voiceGain("open")).toBe(1);
    expect(voiceGain("fist")).toBe(0);
  });
});
