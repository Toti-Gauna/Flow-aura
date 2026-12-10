import { describe, expect, it } from "vitest";

import { defineCopy, pick } from "@/lib/i18n/copy";
import { capitalize, formatList, formatNumber, formatRelative, plural } from "@/lib/i18n/format";
import {
  isLocale,
  localeFromPath,
  localizePath,
  preferredLocale,
  stripLocale,
  switchLocalePath,
} from "@/lib/i18n/locales";

describe("rutas por idioma", () => {
  it("reconoce los idiomas de Aura", () => {
    expect(isLocale("es")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("pt")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it("el inglés vive bajo /en y el español sin prefijo", () => {
    expect(localeFromPath("/en")).toBe("en");
    expect(localeFromPath("/en/home")).toBe("en");
    expect(localeFromPath("/home")).toBe("es");
    expect(localeFromPath("/english")).toBe("es");
    expect(stripLocale("/en/title/brillo")).toBe("/title/brillo");
    expect(stripLocale("/en")).toBe("/");
    expect(stripLocale("/home")).toBe("/home");
  });

  it("localiza rutas internas con su query y su hash, y deja el resto como está", () => {
    expect(localizePath("/home", "en")).toBe("/en/home");
    expect(localizePath("/", "en")).toBe("/en");
    expect(localizePath("/search?q=neon#top", "en")).toBe("/en/search?q=neon#top");
    expect(localizePath("/en/search?q=neon", "es")).toBe("/search?q=neon");
    expect(localizePath("/en/home", "en")).toBe("/en/home");
    expect(localizePath("https://example.com/home", "en")).toBe("https://example.com/home");
    expect(localizePath("//example.com/home", "en")).toBe("//example.com/home");
    expect(localizePath("?q=1", "en")).toBe("?q=1");
    expect(switchLocalePath("/en/live", "es")).toBe("/live");
  });

  it("elige el primer idioma del navegador que Aura habla", () => {
    expect(preferredLocale(["fr-FR", "en-GB", "es-AR"])).toBe("en");
    expect(preferredLocale(["es-MX"])).toBe("es");
    expect(preferredLocale(["de", "pt-BR"])).toBe("es");
    expect(preferredLocale([])).toBe("es");
  });
});

describe("textos y formatos", () => {
  it("defineCopy y pick devuelven el idioma pedido", () => {
    const copy = defineCopy({ es: { hola: "Hola" }, en: { hola: "Hi" } });
    expect(copy.en.hola).toBe("Hi");
    expect(pick("es", { es: "Sí", en: "Yes" })).toBe("Sí");
  });

  it("números, listas y plurales según el idioma", () => {
    expect(formatNumber("es", 10528)).toBe("10.528");
    expect(formatNumber("en", 10528)).toBe("10,528");
    expect(formatList("es", ["Drama", "Comedia", "Thriller"])).toBe("Drama, Comedia y Thriller");
    expect(formatList("en", ["Drama", "Comedy", "Thriller"])).toBe("Drama, Comedy, and Thriller");
    expect(plural("es", 1, { one: "título", other: "títulos" })).toBe("título");
    expect(plural("en", 2, { one: "title", other: "titles" })).toBe("titles");
    expect(capitalize("es", "ñandú")).toBe("Ñandú");
  });

  it("tiempo relativo con la unidad más grande que entra", () => {
    expect(formatRelative("es", -180)).toBe("hace 3 minutos");
    expect(formatRelative("en", -180)).toBe("3 minutes ago");
    expect(formatRelative("en", -2 * 86_400)).toBe("2 days ago");
    expect(formatRelative("es", -86_400)).toBe("ayer");
  });
});
