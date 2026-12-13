import { describe, expect, it } from "vitest";

import {
  audioOptions,
  audioTrackId,
  languageLabel,
  matchLanguage,
  textOptions,
  type RawAudioTrack,
  type RawTextTrack,
} from "@/lib/player/tracks";

const audio = (language: string, extra: Partial<RawAudioTrack> = {}): RawAudioTrack => ({
  language,
  label: null,
  roles: [],
  active: false,
  ...extra,
});

const text = (id: string, language: string, extra: Partial<RawTextTrack> = {}): RawTextTrack => ({
  id,
  language,
  label: null,
  kind: "subtitle",
  roles: [],
  active: false,
  ...extra,
});

describe("nombres de idiomas", () => {
  it("suma la región entre paréntesis", () => {
    expect(languageLabel("es")).toBe("Español");
    expect(languageLabel("es-419")).toBe("Español (Latinoamérica)");
    expect(languageLabel("es-ES")).toBe("Español (España)");
    expect(languageLabel("pt-BR")).toBe("Portugués (Brasil)");
    expect(languageLabel("en", "en")).toBe("English");
    expect(languageLabel("es-419", "en")).toBe("Spanish (Latin America)");
  });

  it("acepta códigos de tres letras y deja vacío lo desconocido", () => {
    expect(languageLabel("eng")).toBe("Inglés");
    expect(languageLabel("spa")).toBe("Español");
    expect(languageLabel("und")).toBe("");
    expect(languageLabel("")).toBe("");
  });
});

describe("doblaje (pistas de audio)", () => {
  it("con varios audios marca el original por los roles del stream", () => {
    const options = audioOptions([
      audio("en", { roles: ["main"], active: true }),
      audio("es-419", { roles: ["dub"] }),
      audio("pt-BR", { roles: ["dub"] }),
    ]);
    expect(options.map((option) => option.label)).toEqual([
      "Inglés (original)",
      "Español (Latinoamérica)",
      "Portugués (Brasil)",
    ]);
    expect(options.map((option) => option.original)).toEqual([true, false, false]);
    expect(options[0]?.active).toBe(true);
    expect(options[1]?.language).toBe("es-419");
  });

  it("el idioma original del catálogo manda sobre los roles", () => {
    const options = audioOptions([audio("en", { roles: ["main"] }), audio("ja"), audio("es")], {
      originalLanguage: "ja",
    });
    expect(options.map((option) => option.label)).toEqual([
      "Inglés",
      "Japonés (original)",
      "Español",
    ]);
  });

  it("sin roles ni idioma original no inventa cuál es el original", () => {
    const options = audioOptions([audio("en"), audio("fr"), audio("es")]);
    expect(options.some((option) => option.original)).toBe(false);
    expect(options.map((option) => option.label)).toEqual(["Inglés", "Francés", "Español"]);
  });

  it("un solo audio es el original; sin idioma, 'Audio original'", () => {
    expect(audioOptions([audio("en", { active: true })])[0]).toMatchObject({
      label: "Inglés (original)",
      original: true,
      active: true,
    });
    expect(audioOptions([audio("und")])[0]?.label).toBe("Audio original");
    expect(audioOptions([audio("")], { locale: "en" })[0]?.label).toBe("Original audio");
  });

  it("junta los bitrates de una misma pista y conserva la activa", () => {
    const options = audioOptions([
      audio("en", { roles: ["main"] }),
      audio("en", { roles: ["main"], active: true }),
      audio("es", { roles: ["dub"] }),
    ]);
    expect(options).toHaveLength(2);
    expect(options[0]?.active).toBe(true);
  });

  it("distingue la audiodescripción y los comentarios", () => {
    const options = audioOptions([
      audio("es", { roles: ["main"] }),
      audio("es", { roles: ["description"] }),
      audio("es", { roles: ["commentary"] }),
    ]);
    expect(options.map((option) => option.label)).toEqual([
      "Español (original)",
      "Español · Audiodescripción",
      "Español · Comentarios",
    ]);
    expect(options.map((option) => option.variant)).toEqual(["main", "description", "commentary"]);
  });

  it("dos pistas con el mismo nombre se distinguen con la etiqueta del stream", () => {
    const options = audioOptions([
      audio("en", { label: "Stereo" }),
      audio("en", { label: "5.1" }),
      audio("es"),
    ]);
    expect(options.map((option) => option.label)).toEqual([
      "Inglés · Stereo",
      "Inglés · 5.1",
      "Español",
    ]);
    expect(new Set(options.map((option) => option.id)).size).toBe(3);
  });

  it("el id no depende del orden de los roles", () => {
    expect(audioTrackId(audio("es", { roles: ["dub", "main"] }))).toBe(
      audioTrackId(audio("es", { roles: ["main", "dub"] })),
    );
  });
});

describe("subtítulos (pistas de texto)", () => {
  it("nombra por idioma, marca las CC y saca las forzadas", () => {
    const options = textOptions([
      text("1", "es"),
      text("2", "es", { kind: "caption" }),
      text("3", "en", { roles: ["caption"] }),
      text("4", "es", { forced: true }),
      text("5", "pt-BR", { active: true }),
    ]);
    expect(options.map((option) => option.label)).toEqual([
      "Español",
      "Español [CC]",
      "Inglés [CC]",
      "Portugués (Brasil)",
    ]);
    expect(options.map((option) => option.captions)).toEqual([false, true, true, false]);
    expect(options.at(-1)).toMatchObject({ id: "5", active: true, language: "pt-BR" });
  });

  it("avisa cuáles son de demostración", () => {
    expect(textOptions([text("1", "es", { sideloaded: true })])[0]?.label).toBe("Español · demo");
  });

  it("sin idioma usa la etiqueta del stream o un número", () => {
    const options = textOptions([text("1", "und", { label: "Signs" }), text("2", "")], "en");
    expect(options.map((option) => option.label)).toEqual(["Signs", "Subtitles 2"]);
  });
});

describe("idioma preferido", () => {
  const options = [
    { language: "en" },
    { language: "es-419" },
    { language: "es" },
    { language: "" },
  ];

  it("primero la etiqueta exacta, después el idioma base", () => {
    expect(matchLanguage(options, "es-419")).toBe(options[1]);
    expect(matchLanguage(options, "es")).toBe(options[2]);
    expect(matchLanguage(options, "es-AR")).toBe(options[2]);
    expect(matchLanguage([{ language: "es-419" }], "es")).toEqual({ language: "es-419" });
    expect(matchLanguage(options, "EN-us")).toBe(options[0]);
  });

  it("sin preferencia o sin coincidencia no elige nada", () => {
    expect(matchLanguage(options, null)).toBeNull();
    expect(matchLanguage(options, "fr")).toBeNull();
    expect(matchLanguage(options, "und")).toBeNull();
  });
});
