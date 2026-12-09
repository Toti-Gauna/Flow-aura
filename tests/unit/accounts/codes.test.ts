import { describe, expect, it } from "vitest";

import {
  createUserCode,
  deviceName,
  formatUserCode,
  normalizeUserCode,
  USER_CODE_ALPHABET,
  USER_CODE_LENGTH,
} from "@/lib/accounts";

describe("código de activación", () => {
  it("tiene 8 letras del alfabeto sin vocales", () => {
    for (let i = 0; i < 200; i += 1) {
      const code = createUserCode();
      expect(code).toHaveLength(USER_CODE_LENGTH);
      for (const letter of code) expect(USER_CODE_ALPHABET).toContain(letter);
    }
    expect(USER_CODE_ALPHABET).not.toMatch(/[AEIOUY]/);
  });

  it("no se repite entre pedidos", () => {
    const codes = new Set(Array.from({ length: 500 }, createUserCode));
    expect(codes.size).toBe(500);
  });

  it("se muestra con guion y acepta lo que tipea la persona", () => {
    expect(formatUserCode("BKTRMZQW")).toBe("BKTR-MZQW");
    expect(normalizeUserCode("bktr-mzqw")).toBe("BKTRMZQW");
    expect(normalizeUserCode(" BKTR MZQW ")).toBe("BKTRMZQW");
  });

  it("rechaza largos o letras que no puede tener", () => {
    expect(normalizeUserCode("BKTR-MZQ")).toBeNull();
    expect(normalizeUserCode("BKTR-MZQWX")).toBeNull();
    expect(normalizeUserCode("BATR-MZQW")).toBeNull();
    expect(normalizeUserCode("")).toBeNull();
  });

  it("nombra el dispositivo por su user agent", () => {
    expect(deviceName("Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0)", "tv")).toBe("Samsung Smart TV");
    expect(deviceName("Mozilla/5.0 (Web0S; Linux/SmartTV)", "tv")).toBe("LG Smart TV");
    expect(deviceName("Mozilla/5.0 (Linux; Android 12; BRAVIA 4K)", "tv")).toBe("Android TV");
    expect(deviceName("Mozilla/5.0", "tv")).toBe("Smart TV");
    expect(deviceName("Mozilla/5.0 (iPhone)", "mobile")).toBe("Celular");
    expect(deviceName("Mozilla/5.0 (Macintosh)", "desktop")).toBe("Navegador");
  });
});
