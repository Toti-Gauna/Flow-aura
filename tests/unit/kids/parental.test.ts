import { beforeEach, describe, expect, it } from "vitest";

import {
  allowedInKids,
  isValidPin,
  PARENTAL_KEY,
  parentalChallenge,
  parentalSettings,
  resetParentalCache,
  setKidsLimit,
  setPin,
  verifyPin,
} from "@/lib/kids/parental";

beforeEach(() => {
  window.localStorage.clear();
  resetParentalCache();
});

describe("control parental", () => {
  it("arranca sin PIN y solo con títulos infantiles", () => {
    expect(parentalSettings()).toEqual({ pinHash: null, limit: "kids" });
    expect(verifyPin("1234")).toBe(false);
    expect(allowedInKids({ isKids: true, maturity: "ATP" }, "kids")).toBe(true);
    expect(allowedInKids({ isKids: false, maturity: "ATP" }, "kids")).toBe(false);
  });

  it("guarda el PIN como hash y lo verifica", () => {
    setPin("4821");
    const stored = window.localStorage.getItem(PARENTAL_KEY)!;
    expect(stored).not.toContain("4821");
    resetParentalCache();
    expect(verifyPin("4821")).toBe(true);
    expect(verifyPin("4820")).toBe(false);
    setPin(null);
    expect(verifyPin("4821")).toBe(false);
  });

  it("rechaza PIN que no sean 4 dígitos", () => {
    expect(isValidPin("12a4")).toBe(false);
    expect(isValidPin("123")).toBe(false);
    expect(() => setPin("12345")).toThrow();
  });

  it("con límite +13 suma títulos familiares hasta +13", () => {
    setKidsLimit("+13");
    const { limit } = parentalSettings();
    expect(allowedInKids({ isKids: false, maturity: "+13" }, limit)).toBe(true);
    expect(allowedInKids({ isKids: false, maturity: "+16" }, limit)).toBe(false);
  });

  it("la cuenta para adultos tiene la respuesta correcta", () => {
    const values = [0, 0.5, 0.999];
    for (const value of values) {
      const { question, answer } = parentalChallenge(() => value);
      const [, a, b] = /(\d+) × (\d+)/.exec(question)!;
      expect(Number(answer)).toBe(Number(a) * Number(b));
    }
  });
});
