import { icons } from "lucide-react";
import { describe, expect, it } from "vitest";

import { ACHIEVEMENTS, QUESTS, SEASON_PASS, SEASON_PASS_REWARDS } from "@/lib/gamification/catalog";

describe("catálogo de gamificación", () => {
  it("60 logros con claves únicas y XP creciente por familia", () => {
    expect(ACHIEVEMENTS).toHaveLength(60);
    expect(new Set(ACHIEVEMENTS.map((a) => a.key)).size).toBe(60);
    const families = Map.groupBy(ACHIEVEMENTS, (a) => a.key.replace(/-\d+$/, ""));
    expect(families.size).toBe(12);
    for (const tiers of families.values()) {
      expect(tiers).toHaveLength(5);
      const thresholds = tiers.map((t) => t.threshold);
      expect(thresholds).toEqual([...thresholds].sort((a, b) => a - b));
      expect(new Set(thresholds).size).toBe(5);
      expect(tiers.at(-1)?.rarity).toBe("LEGENDARY");
    }
  });

  it("cada ícono existe en Lucide", () => {
    for (const achievement of ACHIEVEMENTS) {
      expect(icons, achievement.key).toHaveProperty(achievement.icon);
    }
  });

  it("30 misiones: 10 diarias, 12 semanales y 8 de temporada", () => {
    expect(QUESTS).toHaveLength(30);
    expect(new Set(QUESTS.map((q) => q.key)).size).toBe(30);
    const count = (cadence: string) => QUESTS.filter((q) => q.cadence === cadence).length;
    expect([count("DAILY"), count("WEEKLY"), count("SEASONAL")]).toEqual([10, 12, 8]);
    expect(QUESTS.every((q) => q.goal > 0 && q.xp > 0)).toBe(true);
  });

  it("el pase de temporada tiene premio premium en cada nivel", () => {
    const premium = SEASON_PASS_REWARDS.filter((r) => r.premium).map((r) => r.tier);
    expect(premium).toEqual(Array.from({ length: SEASON_PASS.tiers }, (_, i) => i + 1));
    const keys = SEASON_PASS_REWARDS.map((r) => `${r.tier}-${r.premium}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
