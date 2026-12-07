import { describe, expect, it } from "vitest";

import { degradeTier } from "@/components/games/aura-flow/use-capability";
import { FpsGovernor } from "@/lib/games/aura-flow/fps-governor";

/** Simula `ms` milisegundos a `fps` cuadros por segundo; devuelve cuántas bajadas pidió. */
function run(governor: FpsGovernor, start: number, ms: number, fps: number) {
  let downgrades = 0;
  let time = start;
  const step = 1000 / fps;
  while (time < start + ms) {
    time += step;
    if (governor.frame(time)) downgrades++;
  }
  return { downgrades, time };
}

describe("regulador de cuadros", () => {
  it("a 60 fps no baja nunca", () => {
    const governor = new FpsGovernor();
    governor.frame(0);
    expect(run(governor, 0, 20_000, 60).downgrades).toBe(0);
  });

  it("a 30 fps baja un tier tras ~2 s y vuelve a medir", () => {
    const governor = new FpsGovernor();
    governor.frame(0);
    expect(run(governor, 0, 1_900, 30).downgrades).toBe(0);
    const governor2 = new FpsGovernor();
    governor2.frame(0);
    expect(run(governor2, 0, 2_700, 30).downgrades).toBe(1);
    expect(run(governor2, 2_700, 5_000, 30).downgrades).toBeGreaterThanOrEqual(1);
  });

  it("una caída breve o una pausa larga no cuentan", () => {
    const governor = new FpsGovernor();
    governor.frame(0);
    let { time } = run(governor, 0, 1_000, 60);
    ({ time } = run(governor, time, 1_000, 30));
    ({ time } = run(governor, time, 1_000, 60));
    expect(run(governor, time, 1_000, 30).downgrades).toBe(0);
    // Pestaña oculta: un salto de 5 s reinicia la medición.
    expect(governor.frame(time + 6_000)).toBe(false);
  });

  it("los tiers bajan de a uno y nunca debajo de lite", () => {
    expect(degradeTier("ultra", 1)).toBe("high");
    expect(degradeTier("high", 2)).toBe("lite");
    expect(degradeTier("balanced", 5)).toBe("lite");
    expect(degradeTier("high", 0)).toBe("high");
  });
});
