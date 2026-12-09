import { describe, expect, it } from "vitest";

import { ALBUM_SIZE, albumProgress, buildAlbum, RARITY, rarityFor } from "@/lib/collectibles";
import type { TitleSummary } from "@/lib/content";

const title = (index: number): TitleSummary => ({
  id: `t${index}`,
  slug: `titulo-${index}`,
  type: "movie",
  name: `Título ${index}`,
  year: 2026,
  maturity: "ATP",
  genres: [],
  palette: ["#7b5cff", "#e040fb", "#22d3ee"],
  images: { poster: `/p/${index}.jpg`, backdrop: "", logo: null, depthMap: null },
  qualities: [],
  score: 7,
  isNew: false,
  isKids: false,
  previewUrl: null,
});

describe("rarezas", () => {
  it("los primeros puestos son los más raros", () => {
    expect([0, 1].map(rarityFor)).toEqual(["legendaria", "legendaria"]);
    expect([2, 5].map(rarityFor)).toEqual(["epica", "epica"]);
    expect([6, 13].map(rarityFor)).toEqual(["rara", "rara"]);
    expect([14, 23].map(rarityFor)).toEqual(["comun", "comun"]);
  });

  it("solo la común no tiene lámina y las estrellas suben con la rareza", () => {
    expect(RARITY.comun.foil).toBe(false);
    expect([RARITY.rara, RARITY.epica, RARITY.legendaria].every((r) => r.foil)).toBe(true);
    expect(
      [RARITY.comun, RARITY.rara, RARITY.epica, RARITY.legendaria].map((r) => r.stars),
    ).toEqual([1, 2, 3, 4]);
  });
});

describe("álbum", () => {
  const titles = Array.from({ length: 30 }, (_, index) => title(index));

  it("numera las cartas en orden de popularidad hasta el tamaño del álbum", () => {
    const album = buildAlbum(titles);
    expect(album).toHaveLength(ALBUM_SIZE);
    expect(album.map((card) => card.number)).toEqual(
      Array.from({ length: ALBUM_SIZE }, (_, i) => i + 1),
    );
    expect(album.every((card) => card.total === ALBUM_SIZE)).toBe(true);
    expect(album[0]?.title.slug).toBe("titulo-0");
    expect(album[0]?.rarity).toBe("legendaria");
  });

  it("la primera carta siempre está y las conseguidas son siempre las mismas", () => {
    const album = buildAlbum(titles);
    expect(album[0]?.collected).toBe(true);
    expect(album.map((card) => card.collected)).toEqual(
      buildAlbum(titles).map((card) => card.collected),
    );
    const { collected, total } = albumProgress(album);
    expect(total).toBe(ALBUM_SIZE);
    expect(collected).toBeGreaterThan(1);
    expect(collected).toBeLessThan(ALBUM_SIZE);
  });

  it("con menos títulos, el álbum se achica", () => {
    const album = buildAlbum(titles.slice(0, 5));
    expect(album).toHaveLength(5);
    expect(album.every((card) => card.total === 5)).toBe(true);
  });
});
