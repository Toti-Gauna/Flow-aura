// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { deltaE, hexToRgb, isHex, rgbToOklab } from "@/lib/aura/color";
import { auraFromImage } from "@/lib/aura/server";
import { artSeeds, backdropSvg, channelLogoSvg, posterSvg } from "@/lib/content/mock/art";
import { catalog } from "@/lib/content/mock/catalog";
import { CHANNELS } from "@/lib/content/mock/channels";
import palettes from "@/lib/content/mock/palettes.json";

const publicDir = join(process.cwd(), "public");
const lab = (hex: string) => rgbToOklab(hexToRgb(hex));
/**
 * Tolerancia entre máquinas: libvips rasteriza el SVG con pequeñas diferencias según la
 * versión y la CPU, y eso puede mover un píxel de cubo al cuantizar o cambiar el orden de dos
 * colores casi empatados. Una diferencia de 0.04 en OKLab no se distingue en un glow.
 */
const SAME_COLOR = 0.04;
const read = (path: string) => readFileSync(join(publicDir, path), "utf8");

/** Si falla: correr `pnpm content:art` y commitear el resultado. */
describe("arte y paletas commiteados", () => {
  it("cada póster, backdrop y logo coincide con el generador", () => {
    for (const seed of artSeeds()) {
      expect(read(`content/posters/${seed.slug}.svg`)).toBe(posterSvg(seed));
      expect(read(`content/backdrops/${seed.slug}.svg`)).toBe(backdropSvg(seed));
    }
    for (const channel of CHANNELS) {
      expect(read(`content/channels/${channel.slug}.svg`)).toBe(
        channelLogoSvg(channel.name, channel.palette),
      );
    }
  });

  it("cada título usa su paleta precalculada y sus imágenes existen", () => {
    const stored: Record<string, readonly string[]> = palettes.titles;
    expect(Object.keys(stored)).toHaveLength(120);
    for (const { title } of catalog()) {
      expect(title.palette).toEqual(stored[title.slug]);
      expect(title.palette.every(isHex)).toBe(true);
      expect(existsSync(join(publicDir, title.images.poster))).toBe(true);
      expect(existsSync(join(publicDir, title.images.backdrop))).toBe(true);
    }
  });

  it("la paleta guardada es la que sale de extraer el póster con sharp", async () => {
    const sample = artSeeds().filter((_, i) => i % 15 === 0);
    for (const seed of sample) {
      const palette = await auraFromImage(Buffer.from(posterSvg(seed)));
      const stored = palettes.titles[seed.slug as keyof typeof palettes.titles];
      expect(palette).toHaveLength(stored.length);
      for (const color of stored) {
        const closest = Math.min(...palette.map((other) => deltaE(lab(color), lab(other))));
        expect(closest, `${seed.slug}: ${color} no está en ${palette.join(", ")}`).toBeLessThan(
          SAME_COLOR,
        );
      }
    }
  });
});
