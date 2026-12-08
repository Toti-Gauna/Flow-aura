import { describe, expect, it } from "vitest";

import { decideIntro, INTRO_STORAGE_KEY, introBootScript, introParticles } from "@/lib/brand/intro";

function fakeWindow({
  search = "",
  seen = false,
  reduced = false,
  webdriver = false,
}: { search?: string; seen?: boolean; reduced?: boolean; webdriver?: boolean } = {}): Window {
  return {
    location: { search },
    sessionStorage: { getItem: (key: string) => (seen && key === INTRO_STORAGE_KEY ? "1" : null) },
    matchMedia: (query: string) => ({ matches: reduced && query.includes("reduce") }),
    navigator: { webdriver },
  } as unknown as Window;
}

describe("decideIntro", () => {
  it("corre la primera vez de la sesión", () => {
    expect(decideIntro(fakeWindow(), INTRO_STORAGE_KEY)).toBe("play");
  });

  it("se saltea si ya se vio, con movimiento reducido o en navegadores automatizados", () => {
    expect(decideIntro(fakeWindow({ seen: true }), INTRO_STORAGE_KEY)).toBe("skip");
    expect(decideIntro(fakeWindow({ reduced: true }), INTRO_STORAGE_KEY)).toBe("skip");
    expect(decideIntro(fakeWindow({ webdriver: true }), INTRO_STORAGE_KEY)).toBe("skip");
  });

  it("?intro=1 la fuerza y ?intro=0 la saltea", () => {
    expect(
      decideIntro(fakeWindow({ search: "?intro=1", webdriver: true }), INTRO_STORAGE_KEY),
    ).toBe("play");
    expect(decideIntro(fakeWindow({ search: "?intro=0" }), INTRO_STORAGE_KEY)).toBe("skip");
  });

  it("sin sessionStorage (modo privado estricto) igual decide", () => {
    const win = fakeWindow();
    Object.defineProperty(win, "sessionStorage", {
      get() {
        throw new Error("bloqueado");
      },
    });
    expect(decideIntro(win, INTRO_STORAGE_KEY)).toBe("play");
  });
});

describe("introBootScript", () => {
  it("publica la decisión en data-intro y, si algo falla, saltea", () => {
    const script = introBootScript();
    expect(script).toContain("dataset.intro");
    expect(script).toContain(JSON.stringify(INTRO_STORAGE_KEY));
    expect(script).toContain('"skip"');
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
