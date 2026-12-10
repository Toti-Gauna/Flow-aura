import { describe, expect, it } from "vitest";

import { bootLocale } from "@/lib/i18n/boot";

function fakeWindow({
  stored = null,
  languages = ["en-US"],
  pathname = "/home",
  search = "",
  hash = "",
  webdriver = false,
  storageFails = false,
}: {
  stored?: string | null;
  languages?: string[];
  pathname?: string;
  search?: string;
  hash?: string;
  webdriver?: boolean;
  storageFails?: boolean;
}) {
  const store = new Map<string, string>(stored ? [["key", stored]] : []);
  const replaced: string[] = [];
  const win = {
    localStorage: {
      getItem: (key: string) => {
        if (storageFails) throw new Error("bloqueado");
        return store.get(key) ?? null;
      },
      setItem: (key: string, value: string) => store.set(key, value),
    },
    navigator: { languages, language: languages[0] ?? "", webdriver },
    location: { pathname, search, hash, replace: (url: string) => replaced.push(url) },
  } as unknown as Window;
  return { win, store, replaced };
}

const LOCALES = ["es", "en"];

describe("idioma en la primera visita", () => {
  it("un navegador en inglés abre la misma pantalla en inglés, con su query y su hash", () => {
    const { win, store, replaced } = fakeWindow({ search: "?q=neon", hash: "#top" });
    expect(bootLocale(win, "key", "es", LOCALES, "es", "")).toBe("/en/home?q=neon#top");
    expect(replaced).toEqual(["/en/home?q=neon#top"]);
    expect(store.get("key")).toBe("en");
  });

  it("respeta el base path de GitHub Pages y la raíz", () => {
    const { win } = fakeWindow({ pathname: "/Flow-aura/" });
    expect(bootLocale(win, "key", "es", LOCALES, "es", "/Flow-aura")).toBe("/Flow-aura/en/");
  });

  it("un navegador en español que entra por /en vuelve al español", () => {
    const { win } = fakeWindow({ languages: ["es-AR"], pathname: "/en/live" });
    expect(bootLocale(win, "key", "en", LOCALES, "es", "")).toBe("/live");
  });

  it("corre una sola vez: con un idioma guardado manda la dirección", () => {
    const { win, replaced } = fakeWindow({ stored: "es" });
    expect(bootLocale(win, "key", "es", LOCALES, "es", "")).toBeNull();
    expect(replaced).toEqual([]);
  });

  it("no redirige si el idioma ya es el de la página, en pruebas automáticas ni sin storage", () => {
    expect(
      bootLocale(fakeWindow({ languages: ["es"] }).win, "key", "es", LOCALES, "es", ""),
    ).toBeNull();
    expect(
      bootLocale(fakeWindow({ webdriver: true }).win, "key", "es", LOCALES, "es", ""),
    ).toBeNull();
    expect(
      bootLocale(fakeWindow({ storageFails: true }).win, "key", "es", LOCALES, "es", ""),
    ).toBeNull();
  });

  it("un idioma que Aura no habla cae en el español", () => {
    const { win, store } = fakeWindow({ languages: ["de-DE"] });
    expect(bootLocale(win, "key", "es", LOCALES, "es", "")).toBeNull();
    expect(store.get("key")).toBe("es");
  });
});
