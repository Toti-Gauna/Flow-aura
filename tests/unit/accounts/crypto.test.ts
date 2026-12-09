import { describe, expect, it } from "vitest";

import {
  decoyHash,
  fromBase64Url,
  hashSecret,
  randomId,
  randomToken,
  sha256,
  timingSafeEqual,
  toBase64Url,
  verifySecret,
} from "@/lib/accounts/crypto";

const FAST = 1000;

describe("hash de contraseñas y PIN", () => {
  it("guarda PBKDF2 con sal y verifica solo el secreto correcto", async () => {
    const stored = await hashSecret("correcta horse", FAST);
    expect(stored).toMatch(/^pbkdf2\$1000\$[\w-]+\$[\w-]+$/);
    expect(stored).not.toContain("correcta");
    await expect(verifySecret("correcta horse", stored)).resolves.toBe(true);
    await expect(verifySecret("correcta horsE", stored)).resolves.toBe(false);
  });

  it("dos hashes del mismo secreto no se parecen (sal distinta)", async () => {
    const [a, b] = await Promise.all([hashSecret("1234", FAST), hashSecret("1234", FAST)]);
    expect(a).not.toBe(b);
  });

  it("normaliza Unicode: la misma contraseña escrita de dos formas vale igual", async () => {
    const stored = await hashSecret("café", FAST);
    await expect(verifySecret("café", stored)).resolves.toBe(true);
  });

  it("un hash roto o de otro esquema nunca verifica", async () => {
    for (const stored of [
      "",
      "bcrypt$10$x$y",
      "pbkdf2$0$abc$def",
      "pbkdf2$x$abc$def",
      "pbkdf2$10$",
    ]) {
      await expect(verifySecret("1234", stored)).resolves.toBe(false);
    }
  });

  it("el hash señuelo se calcula una vez por cantidad de iteraciones", async () => {
    const first = await decoyHash(FAST);
    await expect(decoyHash(FAST)).resolves.toBe(first);
    await expect(verifySecret("lo-que-sea", first)).resolves.toBe(false);
  });
});

describe("utilidades", () => {
  it("base64url ida y vuelta, sin relleno ni caracteres de URL", () => {
    const bytes = Uint8Array.from({ length: 64 }, (_, i) => (i * 37) % 256);
    const text = toBase64Url(bytes);
    expect(text).not.toMatch(/[+/=]/);
    expect(Array.from(fromBase64Url(text))).toEqual(Array.from(bytes));
  });

  it("tokens e ids aleatorios con el largo esperado", () => {
    expect(randomToken()).toHaveLength(43);
    expect(randomToken()).not.toBe(randomToken());
    expect(randomId("perfil")).toMatch(/^perfil_[\w-]{16}$/);
  });

  it("sha256 en hex", async () => {
    await expect(sha256("abc")).resolves.toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("compara en tiempo constante, también con largos distintos", () => {
    expect(timingSafeEqual(Uint8Array.of(1, 2, 3), Uint8Array.of(1, 2, 3))).toBe(true);
    expect(timingSafeEqual(Uint8Array.of(1, 2, 3), Uint8Array.of(1, 2, 4))).toBe(false);
    expect(timingSafeEqual(Uint8Array.of(1, 2), Uint8Array.of(1, 2, 3))).toBe(false);
  });
});
