import { describe, expect, it } from "vitest";

import {
  AVATAR_IDS,
  avatarLabel,
  fieldErrors,
  isAvatarId,
  isPaletteId,
  MAX_PROFILES,
  PALETTE_IDS,
  paletteColors,
  profileSchema,
  signInSchema,
  signUpSchema,
  suggestedLook,
  syncKeySchema,
} from "@/lib/accounts";

describe("validación de la cuenta", () => {
  it("normaliza el email y recorta el nombre", () => {
    const data = signUpSchema.parse({
      name: "  Ana  ",
      email: "  Ana@Ejemplo.COM ",
      password: "12345678",
    });
    expect(data).toEqual({ name: "Ana", email: "ana@ejemplo.com", password: "12345678" });
  });

  it("explica en castellano qué falta, campo por campo", () => {
    const result = signUpSchema.safeParse({ name: "", email: "no-es-email", password: "corta" });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(fieldErrors(result.error)).toEqual({
      name: "¿Cómo te llamás?",
      email: "Ingresá un email válido.",
      password: "La contraseña necesita al menos 8 caracteres.",
    });
    expect(fieldErrors(result.error, "en")).toEqual({
      name: "What's your name?",
      email: "Enter a valid email.",
      password: "Your password needs at least 8 characters.",
    });
  });

  it("para ingresar alcanza con cualquier contraseña no vacía", () => {
    expect(signInSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
    expect(signInSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });

  it("un perfil necesita nombre, avatar y aura conocidos; el PIN es de 4 dígitos", () => {
    const base = { name: "Mora", avatar: "gato", palette: "rosa", kids: true };
    expect(profileSchema.safeParse(base).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, pin: "0420" }).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, pin: null }).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, pin: "42" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, avatar: "persona" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, palette: "gris" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, name: "x".repeat(21) }).success).toBe(false);
  });

  it("las claves sincronizables son cortas y en minúscula", () => {
    expect(syncKeySchema.safeParse("my-list").success).toBe(true);
    expect(syncKeySchema.safeParse("aura-xp").success).toBe(true);
    expect(syncKeySchema.safeParse("Mi Lista").success).toBe(false);
    expect(syncKeySchema.safeParse("__proto__").success).toBe(false);
  });
});

describe("avatares y auras", () => {
  it("son objetos y animales, con nombre, y las auras tienen tres colores", () => {
    expect(AVATAR_IDS.length).toBeGreaterThanOrEqual(12);
    expect(isAvatarId("cohete")).toBe(true);
    expect(isAvatarId("persona")).toBe(false);
    expect(avatarLabel("gato")).toBe("Gato");
    expect(avatarLabel("gato", "en")).toBe("Cat");
    expect(isPaletteId("lima")).toBe(true);
    for (const id of PALETTE_IDS) expect(paletteColors(id)).toHaveLength(3);
    expect(paletteColors("inexistente")).toEqual(paletteColors(PALETTE_IDS[0]));
  });

  it("sugiere un look distinto para cada uno de los primeros perfiles", () => {
    const looks = Array.from({ length: MAX_PROFILES }, (_, i) => suggestedLook(i));
    expect(new Set(looks.map((look) => look.avatar)).size).toBe(MAX_PROFILES);
    expect(new Set(looks.map((look) => look.palette)).size).toBe(MAX_PROFILES);
  });
});
