import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { newlyRevealed, WordMask } from "@/components/games/aura-flow/word-mask";
import {
  burstParticles,
  celebrationFor,
  deservesCelebration,
  particleAt,
} from "@/lib/games/aura-flow/celebration";
import type { GameResult } from "@/lib/games/aura-flow/protocol";

describe("celebración por tier", () => {
  it("3D en ultra y high, 2D en balanced, nada en lite", () => {
    expect(celebrationFor("ultra", false, true)).toEqual({ kind: "3d", particles: 3000 });
    expect(celebrationFor("high", false, true)).toEqual({ kind: "3d", particles: 1000 });
    expect(celebrationFor("balanced", false, true)).toEqual({ kind: "2d", particles: 300 });
    expect(celebrationFor("lite", false, true)).toEqual({ kind: "none", particles: 0 });
  });

  it("sin WebGL cae a 2D y con movimiento reducido no hay partículas", () => {
    expect(celebrationFor("ultra", false, false)).toEqual({ kind: "2d", particles: 300 });
    expect(celebrationFor("ultra", true, true)).toEqual({ kind: "none", particles: 0 });
  });

  it("se festeja con estrellas, o en maratón con al menos una ronda resuelta", () => {
    const result: GameResult = {
      mode: "classic",
      aura: 0,
      maxAura: 100,
      stars: 0,
      solvedCount: 0,
      playedCount: 2,
      bestCombo: 0,
      roundsPlayed: 2,
      rounds: [],
    };
    expect(deservesCelebration(null)).toBe(false);
    expect(deservesCelebration(result)).toBe(false);
    expect(deservesCelebration({ ...result, stars: 1 })).toBe(true);
    expect(deservesCelebration({ ...result, mode: "marathon", stars: null })).toBe(false);
    expect(deservesCelebration({ ...result, mode: "marathon", stars: null, solvedCount: 3 })).toBe(
      true,
    );
  });

  it("las partículas son deterministas y salen del centro", () => {
    const a = burstParticles(50, 8, 42);
    expect(burstParticles(50, 8, 42)).toEqual(a);
    expect(burstParticles(50, 8, 43)).not.toEqual(a);
    for (const particle of a) {
      expect(particle.color).toBeGreaterThanOrEqual(0);
      expect(particle.color).toBeLessThan(8);
      expect(particleAt(particle, 0).every((value) => value === 0)).toBe(true);
      // Suben al principio.
      expect(particleAt(particle, particle.delay + 0.2)[1]).toBeGreaterThan(0);
    }
  });
});

describe("WordMask", () => {
  it("detecta las letras que se acaban de revelar", () => {
    expect(newlyRevealed("____", "g___")).toEqual([0]);
    expect(newlyRevealed("g___", "g_t_")).toEqual([2]);
    expect(newlyRevealed("g_t_", "gato")).toEqual([1, 3]);
    expect(newlyRevealed("___", "gato")).toEqual([]);
  });

  it("anima solo las letras nuevas y conserva los espacios", () => {
    const { container, rerender } = render(<WordMask text="_____ __" />);
    expect(container.querySelectorAll("[data-fresh]")).toHaveLength(0);
    rerender(<WordMask text="d____ __" />);
    expect(container.querySelectorAll("[data-fresh]")).toHaveLength(1);
    rerender(<WordMask text="dulce de" />);
    expect(container.querySelectorAll("[data-fresh]")).toHaveLength(6);
    expect(container.textContent).toBe("dulce de");
  });
});
