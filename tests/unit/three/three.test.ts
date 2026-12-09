import { describe, expect, it } from "vitest";

import { particleField, sceneMode } from "@/lib/three";
import { TUNNEL, tunnelLayout } from "@/lib/three/tunnel";

describe("sceneMode", () => {
  const base = { reducedMotion: false, webglAvailable: true } as const;

  it("con WebGL para todo, las escenas clave y las extra son 3D", () => {
    expect(sceneMode({ ...base, webgl: "all", kind: "key" })).toBe("3d");
    expect(sceneMode({ ...base, webgl: "all", kind: "extra" })).toBe("3d");
  });

  it("con WebGL solo para escenas clave, las extra quedan en 2D", () => {
    expect(sceneMode({ ...base, webgl: "key-scenes", kind: "key" })).toBe("3d");
    expect(sceneMode({ ...base, webgl: "key-scenes", kind: "extra" })).toBe("2d");
  });

  it("lite, movimiento reducido o sin WebGL: siempre 2D", () => {
    expect(sceneMode({ ...base, webgl: "none", kind: "key" })).toBe("2d");
    expect(sceneMode({ ...base, reducedMotion: true, webgl: "all", kind: "key" })).toBe("2d");
    expect(sceneMode({ ...base, webglAvailable: false, webgl: "all", kind: "key" })).toBe("2d");
  });
});

describe("tunnelLayout", () => {
  it("es determinista y reparte los pósters a lo largo del túnel", () => {
    const slots = tunnelLayout(TUNNEL.count);
    expect(slots).toEqual(tunnelLayout(TUNNEL.count));
    expect(slots).toHaveLength(TUNNEL.count);
    const zs = slots.map((slot) => slot.z);
    expect(Math.max(...zs)).toBeLessThan(TUNNEL.cameraZ);
    expect(Math.min(...zs)).toBeGreaterThan(TUNNEL.cameraZ - 2 - TUNNEL.length - 0.001);
  });

  it("deja libre el centro: ningún póster tapa la cámara", () => {
    for (const slot of tunnelLayout(TUNNEL.count)) {
      const distance = Math.hypot(slot.x, slot.y / TUNNEL.squash);
      expect(distance).toBeGreaterThan(TUNNEL.radius - 0.7);
    }
  });
});

describe("particleField", () => {
  /** Máscara de 4×2 px (escala 1) con dos píxeles pintados: (1,0) y (2,1). */
  const mask = () => {
    const data = new Uint8ClampedArray(4 * 2 * 4);
    data[(0 * 4 + 1) * 4 + 3] = 255;
    data[(1 * 4 + 2) * 4 + 3] = 255;
    return { data, width: 4, height: 2, scale: 1 };
  };

  it("cae solo sobre el dibujo, centrado y con la y hacia arriba", () => {
    const field = particleField(mask(), 200, 10);
    for (let i = 0; i < 200; i++) {
      const x = field.targets[i * 3] ?? NaN;
      const y = field.targets[i * 3 + 1] ?? NaN;
      // Píxel (1,0): x en [-1,0), y en (0,1]. Píxel (2,1): x en [0,1), y en (-1,0].
      const top = x >= -1 && x < 0 && y > 0 && y <= 1;
      const bottom = x >= 0 && x < 1 && y > -1 && y <= 0;
      expect(top || bottom).toBe(true);
    }
  });

  it("parte de una cáscara alrededor del logo y es determinista", () => {
    const field = particleField(mask(), 50, 10);
    for (let i = 0; i < 50; i++) {
      const r = Math.hypot(
        field.starts[i * 3] ?? 0,
        (field.starts[i * 3 + 1] ?? 0) / 0.7,
        field.starts[i * 3 + 2] ?? 0,
      );
      expect(r).toBeGreaterThanOrEqual(7.5 - 1e-4);
      expect(r).toBeLessThanOrEqual(12.5 + 1e-4);
      expect(field.seeds[i]).toBeGreaterThanOrEqual(0);
      expect(field.seeds[i]).toBeLessThan(1);
    }
    expect(Array.from(field.targets)).toEqual(Array.from(particleField(mask(), 50, 10).targets));
  });

  it("sin dibujo devuelve las partículas en el origen", () => {
    const empty = { data: new Uint8ClampedArray(16), width: 2, height: 2, scale: 1 };
    const field = particleField(empty, 3, 10);
    expect(Array.from(field.targets)).toEqual(Array(9).fill(0));
  });
});
