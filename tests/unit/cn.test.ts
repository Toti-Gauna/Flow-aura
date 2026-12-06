import { describe, expect, it } from "vitest";

import { cn } from "@/lib/utils/cn";

describe("cn", () => {
  it("une clases y descarta valores falsy", () => {
    expect(cn("a", false, undefined, null, "b")).toBe("a b");
  });

  it("resuelve conflictos de Tailwind: gana la última clase", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("acepta objetos y arrays condicionales", () => {
    expect(cn(["a", { b: true, c: false }])).toBe("a b");
  });
});
