import { describe, expect, it } from "vitest";

import { fxLevelFor } from "@/components/games/aura-flow/board-canvas";
import { acceptsPointer, newStrokeId, PEN_PRIORITY_MS } from "@/lib/games/aura-flow/stroke/input";

const touch = { pointerType: "touch", button: 0, width: 20, height: 20, timeStamp: 10_000 };
const idle = { active: false, penSeenAt: Number.NEGATIVE_INFINITY };

describe("entrada del pad", () => {
  it("un solo puntero a la vez", () => {
    expect(acceptsPointer(touch, idle)).toBe(true);
    expect(acceptsPointer(touch, { ...idle, active: true })).toBe(false);
  });

  it("el mouse dibuja solo con el botón principal", () => {
    const mouse = { ...touch, pointerType: "mouse" };
    expect(acceptsPointer(mouse, idle)).toBe(true);
    expect(acceptsPointer({ ...mouse, button: 2 }, idle)).toBe(false);
  });

  it("rechazo de palma: contactos grandes y dedos mientras se usa el lápiz", () => {
    expect(acceptsPointer({ ...touch, width: 80, height: 70 }, idle)).toBe(false);
    const penJustUsed = { active: false, penSeenAt: touch.timeStamp - 200 };
    expect(acceptsPointer(touch, penJustUsed)).toBe(false);
    expect(acceptsPointer({ ...touch, pointerType: "pen" }, penJustUsed)).toBe(true);
    const penLongAgo = { active: false, penSeenAt: touch.timeStamp - PEN_PRIORITY_MS - 1 };
    expect(acceptsPointer(touch, penLongAgo)).toBe(true);
  });

  it("ids de trazo cortos y válidos para el protocolo", () => {
    const ids = new Set(Array.from({ length: 200 }, () => newStrokeId()));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(/^[0-9a-z]{1,32}$/);
  });

  it("efectos según pantalla, tier y movimiento reducido", () => {
    expect(fxLevelFor("board", "high", false)).toBe("full");
    expect(fxLevelFor("board", "balanced", false)).toBe("reduced");
    expect(fxLevelFor("pad", "ultra", false)).toBe("reduced");
    expect(fxLevelFor("preview", "lite", false)).toBe("off");
    expect(fxLevelFor("board", "ultra", true)).toBe("off");
  });
});
