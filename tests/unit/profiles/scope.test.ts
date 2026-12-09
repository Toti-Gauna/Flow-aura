import { beforeEach, describe, expect, it } from "vitest";

import type { TitleSummary } from "@/lib/content";
import { GAMIFICATION_KEY } from "@/lib/gamification/store";
import {
  PARENTAL_KEY,
  parentalSettings,
  resetParentalCache,
  setKidsLimit,
} from "@/lib/kids/parental";
import { react, REACTIONS_KEY, resetReactionsCache } from "@/lib/library/reactions";
import {
  LIBRARY_KEYS,
  libraryItems,
  resetLibraryCache,
  toggleInLibrary,
} from "@/lib/library/store";
import { getProgress, PROGRESS_KEY, resetProgressCache, saveProgress } from "@/lib/player/progress";
import {
  accountScopedKey,
  parseProfileRef,
  PROFILE_KEY,
  scopedKey,
  scopeOf,
  setActiveProfile,
} from "@/lib/profiles";
import {
  onStoredWrite,
  resetScopeCache,
  serializeProfileRef,
  setActiveProfileRef,
} from "@/lib/profiles/scope";

const record = (slug: string, position: number) => ({
  slug,
  title: { slug } as TitleSummary,
  episode: null,
  position,
  duration: 3000,
  updatedAt: 1,
});

const ANA = { kind: "account", accountId: "cuenta_ana", id: "perfil_mora" } as const;

beforeEach(() => {
  window.localStorage.clear();
  resetScopeCache();
  resetLibraryCache();
  resetReactionsCache();
  resetProgressCache();
  resetParentalCache();
});

describe("referencia al perfil activo", () => {
  it("lee perfiles demo y de cuentas, e ignora lo que no entiende", () => {
    expect(parseProfileRef("familia")).toEqual({ kind: "demo", id: "familia" });
    expect(parseProfileRef("cuenta:cuenta_ana:perfil_mora")).toEqual(ANA);
    expect(parseProfileRef("cuenta:solo-cuenta")).toBeNull();
    expect(parseProfileRef(null)).toBeNull();
    expect(serializeProfileRef(ANA)).toBe("cuenta:cuenta_ana:perfil_mora");
  });

  it("'Principal' y ningún perfil usan las claves de siempre", () => {
    expect(scopeOf(null)).toBeNull();
    expect(scopeOf({ kind: "demo", id: "principal" })).toBeNull();
    expect(scopeOf({ kind: "demo", id: "kids" })).toBe("demo-kids");
    expect(scopeOf(ANA)).toBe("cuenta_ana.perfil_mora");
  });

  it("la clave cambia con el perfil; los datos de la cuenta, solo con la cuenta", () => {
    expect(scopedKey("flow-aura:my-list")).toBe("flow-aura:my-list");
    setActiveProfile("invitado");
    expect(window.localStorage.getItem(PROFILE_KEY)).toBe("invitado");
    expect(scopedKey("flow-aura:my-list")).toBe("flow-aura:my-list@demo-invitado");
    expect(accountScopedKey(PARENTAL_KEY)).toBe(PARENTAL_KEY);

    setActiveProfileRef(ANA);
    expect(window.localStorage.getItem(PROFILE_KEY)).toBe("cuenta:cuenta_ana:perfil_mora");
    expect(scopedKey("flow-aura:my-list")).toBe("flow-aura:my-list@cuenta_ana.perfil_mora");
    expect(accountScopedKey(PARENTAL_KEY)).toBe(`${PARENTAL_KEY}@cuenta_ana`);

    setActiveProfileRef(null);
    expect(window.localStorage.getItem(PROFILE_KEY)).toBeNull();
  });
});

describe("datos por perfil", () => {
  it("cada perfil tiene su Mi Lista, sus reacciones y su progreso", () => {
    setActiveProfile("principal");
    toggleInLibrary("myList", "distrito-neon");
    react("distrito-neon", "love");
    saveProgress(record("distrito-neon", 600));

    setActiveProfileRef(ANA);
    expect(libraryItems("myList")).toEqual([]);
    expect(getProgress("distrito-neon")).toBeNull();
    toggleInLibrary("myList", "la-ultima-orbita");
    react("la-ultima-orbita", "like");

    // "Principal" sigue en las claves de siempre; la cuenta, en las suyas.
    expect(JSON.parse(window.localStorage.getItem(LIBRARY_KEYS.myList)!)).toEqual([
      "distrito-neon",
    ]);
    expect(
      JSON.parse(window.localStorage.getItem(`${LIBRARY_KEYS.myList}@cuenta_ana.perfil_mora`)!),
    ).toEqual(["la-ultima-orbita"]);
    expect(window.localStorage.getItem(`${REACTIONS_KEY}@cuenta_ana.perfil_mora`)).toContain(
      "like",
    );
    expect(window.localStorage.getItem(PROGRESS_KEY)).toContain("distrito-neon");

    setActiveProfile("principal");
    expect(libraryItems("myList")).toEqual(["distrito-neon"]);
    expect(getProgress("distrito-neon")?.position).toBe(600);
  });

  it("el control parental es de la cuenta: lo comparten sus perfiles", () => {
    setActiveProfileRef(ANA);
    setKidsLimit("+13");
    setActiveProfileRef({ ...ANA, id: "perfil_beto" });
    resetParentalCache();
    expect(parentalSettings().limit).toBe("+13");
    setActiveProfile("principal");
    resetParentalCache();
    expect(parentalSettings().limit).toBe("kids");
  });

  it("cada escritura avisa (para subirla a la cuenta), también la gamificación", () => {
    const writes: string[] = [];
    const off = onStoredWrite((base) => writes.push(base));
    toggleInLibrary("reminders", "estreno");
    react("estreno", "like");
    saveProgress(record("estreno", 10));
    off();
    toggleInLibrary("myList", "estreno");
    expect(writes).toEqual([LIBRARY_KEYS.reminders, REACTIONS_KEY, GAMIFICATION_KEY, PROGRESS_KEY]);
  });
});
