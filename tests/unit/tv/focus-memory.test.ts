import { beforeEach, describe, expect, it, vi } from "vitest";

const { exists, setFocus } = vi.hoisted(() => ({
  exists: new Set<string>(),
  setFocus: vi.fn(),
}));

vi.mock("@/components/tv/spatial", () => ({
  SpatialNavigation: { doesFocusableExist: (key: string) => exists.has(key) },
  setFocus,
}));

import {
  clearFocusMemory,
  contentFocusKey,
  rememberFocus,
  requestInitialFocus,
} from "@/components/tv/focus-memory";

beforeEach(() => {
  clearFocusMemory();
  exists.clear();
  setFocus.mockClear();
});

describe("memoria de foco", () => {
  it("devuelve el último foco de contenido de la pantalla", () => {
    exists.add("rail-new:brillo");
    rememberFocus("/home", "rail-new:brillo");
    expect(contentFocusKey("/home")).toBe("rail-new:brillo");
    expect(contentFocusKey("/live")).toBeUndefined();
  });

  it("si el recordado ya no existe, usa el de entrada", async () => {
    exists.add("rail-top10:distrito-neon");
    rememberFocus("/home", "rail-new:desaparecido");
    requestInitialFocus("/home", "rail-top10:distrito-neon");
    expect(contentFocusKey("/home")).toBe("rail-top10:distrito-neon");
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(setFocus).toHaveBeenCalledWith("rail-top10:distrito-neon");
  });

  it("al volver a una pantalla enfoca lo recordado en vez de la entrada", async () => {
    exists.add("rail-top10:distrito-neon").add("rail-trending:latido-cero");
    rememberFocus("/home", "rail-trending:latido-cero");
    requestInitialFocus("/home", "rail-top10:distrito-neon");
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(setFocus).toHaveBeenCalledTimes(1);
    expect(setFocus).toHaveBeenCalledWith("rail-trending:latido-cero");
  });

  it("varias solicitudes en el mismo cuadro enfocan una sola vez", async () => {
    exists.add("a").add("b");
    requestInitialFocus("/home", "a");
    requestInitialFocus("/title/x", "b");
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(setFocus).toHaveBeenCalledTimes(1);
    expect(setFocus).toHaveBeenCalledWith("b");
  });
});
