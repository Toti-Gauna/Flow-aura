import { beforeEach, describe, expect, it } from "vitest";

import {
  DEFAULT_VOICE_PREFS,
  loadVoicePrefs,
  requiresWakeWord,
  resetVoicePrefsCache,
  saveVoicePrefs,
  VOICE_PREFS_KEY,
} from "@/lib/voice";

describe("preferencias de la voz", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetVoicePrefsCache();
  });

  it("sin nada guardado: apagada y con «Aura» solo mientras hay un video", () => {
    expect(VOICE_PREFS_KEY).toBe("flow-aura:voice:prefs");
    expect(loadVoicePrefs()).toEqual({ enabled: false, wakeWord: "playing" });
    expect(loadVoicePrefs()).toBe(DEFAULT_VOICE_PREFS);
  });

  it("guarda de a un campo y lo vuelve a leer", () => {
    saveVoicePrefs({ enabled: true });
    saveVoicePrefs({ wakeWord: "never" });
    expect(JSON.parse(window.localStorage.getItem(VOICE_PREFS_KEY) ?? "null")).toEqual({
      enabled: true,
      wakeWord: "never",
    });
    resetVoicePrefsCache();
    expect(loadVoicePrefs()).toEqual({ enabled: true, wakeWord: "never" });
  });

  it("lo guardado que no sirve vuelve a los valores de fábrica", () => {
    window.localStorage.setItem(VOICE_PREFS_KEY, "{no es json");
    expect(loadVoicePrefs()).toEqual(DEFAULT_VOICE_PREFS);
    resetVoicePrefsCache();
    window.localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify({ enabled: "sí", wakeWord: 3 }));
    expect(loadVoicePrefs()).toEqual(DEFAULT_VOICE_PREFS);
    resetVoicePrefsCache();
    window.localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify([true]));
    expect(loadVoicePrefs()).toEqual(DEFAULT_VOICE_PREFS);
  });

  it("requiresWakeWord: con un video sonando, siempre o nunca", () => {
    expect(requiresWakeWord("playing", true)).toBe(true);
    expect(requiresWakeWord("playing", false)).toBe(false);
    expect(requiresWakeWord("always", false)).toBe(true);
    expect(requiresWakeWord("always", true)).toBe(true);
    expect(requiresWakeWord("never", true)).toBe(false);
    expect(requiresWakeWord("never", false)).toBe(false);
  });
});
