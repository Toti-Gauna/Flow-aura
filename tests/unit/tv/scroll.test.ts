import { describe, expect, it } from "vitest";

import { RAIL_ANCHOR, railScrollTarget, ROW_ANCHOR, rowScrollTarget } from "@/components/tv/scroll";

describe("railScrollTarget", () => {
  it("no mueve el rail para los primeros ítems", () => {
    expect(railScrollTarget(32, 1600, 4000)).toBe(0);
  });

  it("ancla el ítem enfocado cerca del borde izquierdo", () => {
    expect(railScrollTarget(1000, 1600, 4000)).toBe(1000 - 1600 * RAIL_ANCHOR);
  });

  it("nunca pasa del final del rail", () => {
    expect(railScrollTarget(3800, 1600, 4000)).toBe(2400);
  });

  it("un rail más corto que la pantalla no scrollea", () => {
    expect(railScrollTarget(900, 1600, 1200)).toBe(0);
  });
});

describe("rowScrollTarget", () => {
  it("las filas que entran arriba de todo dejan la página en 0", () => {
    expect(rowScrollTarget(120, 500, 1080, 5000)).toBe(0);
  });

  it("lleva la fila a la parte alta de la pantalla", () => {
    expect(rowScrollTarget(1500, 500, 1080, 5000)).toBe(1500 - 1080 * ROW_ANCHOR);
  });

  it("no pasa del final del documento", () => {
    expect(rowScrollTarget(4600, 400, 1080, 5000)).toBe(5000 - 1080);
  });
});
