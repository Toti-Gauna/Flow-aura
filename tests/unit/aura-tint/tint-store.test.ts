import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  attachTintScope,
  currentAura,
  FOCUS_RELEASE_MS,
  releaseFocusAura,
  resetAura,
  setFocusAura,
  setPageAura,
} from "@/components/aura/tint-store";
import type { AuraPalette } from "@/lib/aura";

const HERO: AuraPalette = ["#111111", "#222222", "#333333"];
const CARD: AuraPalette = ["#aa0000", "#00aa00", "#0000aa"];
const OTHER: AuraPalette = ["#abcdef", "#fedcba", "#123456"];

let scope: HTMLDivElement;

beforeEach(() => {
  vi.useFakeTimers();
  scope = document.createElement("div");
  attachTintScope(scope);
  resetAura();
});

afterEach(() => {
  attachTintScope(null);
  vi.useRealTimers();
});

describe("re-tinción", () => {
  it("sin fuentes usa el aura de marca (sin variables propias)", () => {
    expect(scope.style.getPropertyValue("--aura-1")).toBe("");
    expect(scope.dataset.auraTinted).toBe("false");
  });

  it("la página tiñe y el foco tiene prioridad", () => {
    setPageAura(HERO);
    expect(scope.style.getPropertyValue("--aura-1")).toBe("#111111");
    const card = Symbol("card");
    setFocusAura(card, CARD);
    expect(currentAura()).toEqual(CARD);
    expect(scope.style.getPropertyValue("--aura-3")).toBe("#0000aa");
  });

  it("al soltar el foco espera antes de volver a la página", () => {
    setPageAura(HERO);
    const card = Symbol("card");
    setFocusAura(card, CARD);
    releaseFocusAura(card);
    expect(currentAura()).toEqual(CARD);
    vi.advanceTimersByTime(FOCUS_RELEASE_MS);
    expect(currentAura()).toEqual(HERO);
  });

  it("pasar a otra tarjeta cancela la vuelta a la página", () => {
    setPageAura(HERO);
    const a = Symbol("a");
    const b = Symbol("b");
    setFocusAura(a, CARD);
    releaseFocusAura(a);
    setFocusAura(b, OTHER);
    vi.advanceTimersByTime(FOCUS_RELEASE_MS * 2);
    expect(currentAura()).toEqual(OTHER);
    releaseFocusAura(a, true);
    expect(currentAura()).toEqual(OTHER);
  });

  it("resetAura vuelve a la marca", () => {
    setPageAura(HERO);
    setFocusAura(Symbol("x"), CARD);
    resetAura();
    expect(currentAura()).toBeNull();
    expect(scope.style.getPropertyValue("--aura-2")).toBe("");
  });
});
