import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { formatSpeed, normalizeSpeed, shortcutAction, SPEEDS, stepSpeed } from "@/lib/player";
import {
  DEFAULT_PLAYBACK_PREFS,
  DEFAULT_SUBTITLE_STYLE,
  getPlaybackPrefs,
  getSubtitleStyle,
  parsePlaybackPrefs,
  parseSubtitleStyle,
  PLAYBACK_PREFS_KEY,
  resetPreferencesCache,
  setPlaybackPrefs,
  setSubtitleStyle,
  SUBTITLES_KEY,
} from "@/lib/player/preferences";

describe("velocidad", () => {
  it("ofrece de 0,5x a 2x", () => {
    expect([...SPEEDS]).toEqual([0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]);
  });

  it("sube y baja de a un paso sin salirse", () => {
    expect(stepSpeed(1, 1)).toBe(1.25);
    expect(stepSpeed(1, -1)).toBe(0.75);
    expect(stepSpeed(1.75, 1)).toBe(2);
    expect(stepSpeed(2, 1)).toBe(2);
    expect(stepSpeed(0.5, -1)).toBe(0.5);
    // Desde un valor que no está en la lista parte del más cercano.
    expect(stepSpeed(1.3, 1)).toBe(1.5);
  });

  it("normaliza lo guardado", () => {
    expect(normalizeSpeed(1.5)).toBe(1.5);
    expect(normalizeSpeed(3)).toBe(2);
    expect(normalizeSpeed(0.1)).toBe(0.5);
    expect(normalizeSpeed("2")).toBe(1);
    expect(normalizeSpeed(Number.NaN)).toBe(1);
    expect(normalizeSpeed(-1)).toBe(1);
  });

  it("la muestra en el formato del idioma", () => {
    expect(formatSpeed(1)).toBe("1x");
    expect(formatSpeed(1.5)).toBe("1,5x");
    expect(formatSpeed(0.75)).toBe("0,75x");
    expect(formatSpeed(1.5, "en")).toBe("1.5x");
  });

  it("tiene atajos de teclado", () => {
    expect(shortcutAction(">")).toBe("speed-up");
    expect(shortcutAction("<")).toBe("speed-down");
  });
});

describe("preferencias del player", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetPreferencesCache();
  });
  afterEach(() => {
    window.localStorage.clear();
    resetPreferencesCache();
  });

  it("sin nada guardado usa los valores de fábrica", () => {
    expect(getSubtitleStyle()).toEqual(DEFAULT_SUBTITLE_STYLE);
    expect(getPlaybackPrefs()).toEqual(DEFAULT_PLAYBACK_PREFS);
    expect(DEFAULT_SUBTITLE_STYLE).toEqual({ size: "m", background: "semi" });
    expect(DEFAULT_PLAYBACK_PREFS).toEqual({ audio: null, text: null, speed: 1 });
  });

  it("guarda la apariencia de los subtítulos en flow-aura:subtitles", () => {
    setSubtitleStyle({ size: "l" });
    setSubtitleStyle({ background: "none" });
    expect(getSubtitleStyle()).toEqual({ size: "l", background: "none" });
    expect(JSON.parse(window.localStorage.getItem(SUBTITLES_KEY) ?? "null")).toEqual({
      size: "l",
      background: "none",
    });
    expect(SUBTITLES_KEY).toBe("flow-aura:subtitles");
  });

  it("guarda audio, subtítulos y velocidad, y los lee al volver", () => {
    setPlaybackPrefs({ audio: "es-419", text: "en" });
    setPlaybackPrefs({ speed: 1.5 });
    resetPreferencesCache();
    expect(getPlaybackPrefs()).toEqual({ audio: "es-419", text: "en", speed: 1.5 });
    setPlaybackPrefs({ text: null });
    expect(JSON.parse(window.localStorage.getItem(PLAYBACK_PREFS_KEY) ?? "null")).toEqual({
      audio: "es-419",
      text: null,
      speed: 1.5,
    });
  });

  it("mantiene la misma referencia mientras no cambia (useSyncExternalStore)", () => {
    setPlaybackPrefs({ speed: 2 });
    expect(getPlaybackPrefs()).toBe(getPlaybackPrefs());
  });

  it("descarta lo que no entiende", () => {
    expect(parseSubtitleStyle({ size: "xl", background: "solid" })).toEqual({
      size: "m",
      background: "solid",
    });
    expect(parseSubtitleStyle("roto")).toEqual(DEFAULT_SUBTITLE_STYLE);
    expect(parsePlaybackPrefs({ audio: 7, text: "", speed: 9 })).toEqual({
      audio: null,
      text: null,
      speed: 2,
    });
    window.localStorage.setItem(SUBTITLES_KEY, "{no es json");
    window.localStorage.setItem(PLAYBACK_PREFS_KEY, JSON.stringify({ speed: "rápido" }));
    resetPreferencesCache();
    expect(getSubtitleStyle()).toEqual(DEFAULT_SUBTITLE_STYLE);
    expect(getPlaybackPrefs()).toEqual(DEFAULT_PLAYBACK_PREFS);
  });
});
