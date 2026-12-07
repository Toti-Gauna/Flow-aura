import { describe, expect, it } from "vitest";

import { CAPABILITIES, CAPABILITY_FEATURES, degradeTier, isCapability } from "@/lib/device";
import { median } from "@/lib/device/probe";

describe("probe y tiers", () => {
  it("la mediana ignora tirones sueltos", () => {
    expect(median([16, 17, 16, 120, 16])).toBe(16);
    expect(median([10, 20])).toBe(15);
    expect(median([])).toBe(0);
  });

  it("los tiers están ordenados y degradan sin pasar de lite", () => {
    expect(CAPABILITIES).toEqual(["lite", "balanced", "high", "ultra"]);
    expect(degradeTier("ultra")).toBe("high");
    expect(degradeTier("balanced", 5)).toBe("lite");
    expect(isCapability("high")).toBe(true);
    expect(isCapability("max")).toBe(false);
  });

  it("la tabla de efectos sigue la sección 8 del prompt", () => {
    expect(CAPABILITY_FEATURES.ultra.particles).toBe(5000);
    expect(CAPABILITY_FEATURES.high.postprocessing).toBe("bloom");
    expect(CAPABILITY_FEATURES.balanced.trailers).toBe("long-focus");
    expect(CAPABILITY_FEATURES.lite).toMatchObject({ webgl: "none", glass: "none", particles: 0 });
  });
});
