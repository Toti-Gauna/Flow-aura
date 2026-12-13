import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  parseTextureManifest,
  TEXTURE_NAMES,
  TEXTURES,
  textureManifestUrl,
  textureUrl,
} from "@/lib/games/motion/textures";

const root = process.cwd();

describe("texturas de los juegos con sensor", () => {
  it("los nombres son únicos y en minúsculas con guiones", () => {
    expect(new Set(TEXTURE_NAMES).size).toBe(TEXTURE_NAMES.length);
    for (const name of TEXTURE_NAMES) expect(name).toMatch(/^[a-z]+(-[a-z]+)*$/);
    for (const texture of TEXTURES) expect(texture.usedIn.length).toBeGreaterThan(10);
  });

  it("el manifiesto solo deja pasar nombres conocidos", () => {
    expect(parseTextureManifest({ available: ["asphalt", "grass.webp", "otra", 3] })).toEqual(
      new Set(["asphalt", "grass"]),
    );
    expect(parseTextureManifest(null).size).toBe(0);
    expect(parseTextureManifest({ available: "asphalt" }).size).toBe(0);
    expect(parseTextureManifest([]).size).toBe(0);
  });

  it("arma las direcciones con el base path", () => {
    expect(textureManifestUrl()).toBe("/textures/manifest.json");
    expect(textureUrl("glow", "/flow-aura")).toBe("/flow-aura/textures/glow.webp");
  });

  it("el manifiesto del repo es válido y solo lista archivos que existen", () => {
    const manifest = JSON.parse(
      readFileSync(join(root, "public/textures/manifest.json"), "utf8"),
    ) as { available: string[] };
    expect(Array.isArray(manifest.available)).toBe(true);
    for (const name of parseTextureManifest(manifest)) {
      expect(() => readFileSync(join(root, `public/textures/${name}.webp`))).not.toThrow();
    }
  });

  it("docs/TEXTURES.md documenta cada textura", () => {
    const doc = readFileSync(join(root, "docs/TEXTURES.md"), "utf8");
    for (const name of TEXTURE_NAMES) expect(doc).toContain(`\`${name}\``);
  });
});
