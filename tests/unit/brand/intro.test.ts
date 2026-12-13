import { describe, expect, it, vi } from "vitest";

import {
  decideIntro,
  INTRO_FAILSAFE_MS,
  INTRO_STORAGE_KEY,
  INTRO_TIMING,
  introBootScript,
  introParticles,
} from "@/lib/brand/intro";

function fakeWindow({
  search = "",
  seen = false,
  off = false,
  reduced = false,
  webdriver = false,
}: {
  search?: string;
  seen?: boolean;
  off?: boolean;
  reduced?: boolean;
  webdriver?: boolean;
} = {}): Window {
  return {
    location: { search },
    sessionStorage: { getItem: (key: string) => (seen && key === INTRO_STORAGE_KEY ? "1" : null) },
    localStorage: { getItem: (key: string) => (off && key === INTRO_STORAGE_KEY ? "off" : null) },
    matchMedia: (query: string) => ({ matches: reduced && query.includes("reduce") }),
    navigator: { webdriver },
  } as unknown as Window;
}

describe("decideIntro", () => {
  it("corre entera la primera vez de la sesión", () => {
    expect(decideIntro(fakeWindow(), INTRO_STORAGE_KEY)).toBe("full");
  });

  it("aparece en cada carga: después de la primera, en su versión corta", () => {
    expect(decideIntro(fakeWindow({ seen: true }), INTRO_STORAGE_KEY)).toBe("short");
  });

  it("con movimiento reducido muestra el logo quieto, se haya visto o no", () => {
    expect(decideIntro(fakeWindow({ reduced: true }), INTRO_STORAGE_KEY)).toBe("still");
    expect(decideIntro(fakeWindow({ reduced: true, seen: true }), INTRO_STORAGE_KEY)).toBe("still");
  });

  it("no corre en navegadores automatizados ni con flow-aura:intro = off (tests e2e)", () => {
    expect(decideIntro(fakeWindow({ webdriver: true }), INTRO_STORAGE_KEY)).toBe("skip");
    expect(decideIntro(fakeWindow({ off: true }), INTRO_STORAGE_KEY)).toBe("skip");
    expect(decideIntro(fakeWindow({ off: true, seen: true }), INTRO_STORAGE_KEY)).toBe("skip");
  });

  it("?intro=1 fuerza la completa y ?intro=0 la saltea", () => {
    expect(
      decideIntro(
        fakeWindow({ search: "?intro=1", webdriver: true, off: true, seen: true }),
        INTRO_STORAGE_KEY,
      ),
    ).toBe("full");
    expect(decideIntro(fakeWindow({ search: "?intro=0" }), INTRO_STORAGE_KEY)).toBe("skip");
  });

  it("sin almacenamiento (modo privado estricto) igual decide", () => {
    const win = fakeWindow();
    for (const area of ["sessionStorage", "localStorage"]) {
      Object.defineProperty(win, area, {
        get() {
          throw new Error("bloqueado");
        },
      });
    }
    expect(decideIntro(win, INTRO_STORAGE_KEY)).toBe("full");
  });
});

describe("duraciones", () => {
  it("la completa dura ~2,4 s y la corta ~1,1 s", () => {
    expect(INTRO_TIMING.full.hold + INTRO_TIMING.full.exit).toBeCloseTo(2.4);
    expect(INTRO_TIMING.short.hold + INTRO_TIMING.short.exit).toBeCloseTo(1.1);
    expect(INTRO_TIMING.still.hold + INTRO_TIMING.still.exit).toBeLessThanOrEqual(1.1);
  });
});

describe("introBootScript", () => {
  it("publica la decisión en data-intro y, si algo falla, saltea", () => {
    const script = introBootScript();
    expect(script).toContain("dataset.intro");
    expect(script).toContain("dataset.introKind");
    expect(script).toContain(JSON.stringify(INTRO_STORAGE_KEY));
    expect(script).toContain('"skip"');
  });

  it("corre en un documento: publica play + la versión y se destraba sola si nadie la monta", () => {
    vi.useFakeTimers();
    const html = { dataset: {} as Record<string, string> };
    const win = fakeWindow();
    const run = new Function("window", "document", "setTimeout", introBootScript());
    run(win, { documentElement: html }, setTimeout);
    expect(html.dataset).toEqual({ intro: "play", introKind: "full" });
    vi.advanceTimersByTime(INTRO_FAILSAFE_MS);
    expect(html.dataset.intro).toBe("done");

    const skipped = { dataset: {} as Record<string, string> };
    run(fakeWindow({ webdriver: true }), { documentElement: skipped }, setTimeout);
    expect(skipped.dataset).toEqual({ intro: "skip", introKind: "skip" });
    vi.useRealTimers();
  });
});

describe("introParticles", () => {
  it("son estables entre renders y salen en todas las direcciones", () => {
    const a = introParticles(36);
    expect(introParticles(36)).toEqual(a);
    expect(a).toHaveLength(36);
    const quadrants = new Set(
      a.map(({ angle }) => `${Math.sign(Math.cos(angle))}${Math.sign(Math.sin(angle))}`),
    );
    expect(quadrants.size).toBe(4);
    for (const particle of a) {
      expect(particle.distance).toBeGreaterThanOrEqual(140);
      expect(particle.size).toBeGreaterThanOrEqual(2);
    }
  });
});
