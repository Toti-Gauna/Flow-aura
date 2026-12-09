import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { DAILY_XP_CAP } from "@/lib/games/aura-flow/meta/xp";
import { resetScopeCache, setActiveProfileRef } from "@/lib/profiles/scope";
import {
  AURA_XP_KEY,
  creditXp,
  dayKey,
  levelFor,
  remainingToday,
  resetXpCache,
  useProfileXp,
  XP_PER_LEVEL,
} from "@/lib/profiles/xp";

const MORA = { kind: "account", accountId: "cuenta_ana", id: "perfil_mora" } as const;
const TODAY = new Date(2026, 11, 9, 20, 0);
const TOMORROW = new Date(2026, 11, 10, 9, 0);

beforeEach(() => {
  window.localStorage.clear();
  resetScopeCache();
  resetXpCache();
  setActiveProfileRef(MORA);
});

describe("XP de Aura Flow en el perfil", () => {
  it("suma XP al perfil activo y lo guarda en su clave", () => {
    const { result } = renderHook(() => useProfileXp());
    expect(result.current.total).toBe(0);
    act(() => void creditXp("partida-1", 120, TODAY));
    expect(result.current.total).toBe(120);
    expect(result.current.days[dayKey(TODAY)]).toBe(120);
    expect(window.localStorage.getItem(`${AURA_XP_KEY}@cuenta_ana.perfil_mora`)).toContain("120");
  });

  it("la misma partida no se acredita dos veces", () => {
    expect(creditXp("partida-1", 120, TODAY)).toBe(120);
    expect(creditXp("partida-1", 120, TODAY)).toBe(0);
    expect(creditXp("partida-2", 0, TODAY)).toBe(0);
  });

  it("respeta el tope diario y al otro día vuelve a sumar", () => {
    expect(creditXp("a", 200, TODAY)).toBe(200);
    expect(creditXp("b", 200, TODAY)).toBe(DAILY_XP_CAP - 200);
    expect(creditXp("c", 50, TODAY)).toBe(0);
    resetXpCache();
    const stored = JSON.parse(
      window.localStorage.getItem(`${AURA_XP_KEY}@cuenta_ana.perfil_mora`)!,
    );
    expect(remainingToday(stored, TODAY)).toBe(0);
    expect(remainingToday(stored, TOMORROW)).toBe(DAILY_XP_CAP);
    expect(creditXp("d", 80, TOMORROW)).toBe(80);
  });

  it("cada perfil tiene su XP", () => {
    creditXp("a", 100, TODAY);
    setActiveProfileRef({ ...MORA, id: "perfil_beto" });
    const { result } = renderHook(() => useProfileXp());
    expect(result.current.total).toBe(0);
  });

  it("un valor roto se lee como cero", () => {
    window.localStorage.setItem(`${AURA_XP_KEY}@cuenta_ana.perfil_mora`, "{no es json");
    resetXpCache();
    const { result } = renderHook(() => useProfileXp());
    expect(result.current).toEqual({ total: 0, days: {}, games: {} });
  });
});

describe("niveles", () => {
  it(`sube de nivel cada ${XP_PER_LEVEL} XP`, () => {
    expect(levelFor(0)).toEqual({ level: 1, progress: 0, toNext: XP_PER_LEVEL });
    expect(levelFor(XP_PER_LEVEL - 1).level).toBe(1);
    expect(levelFor(XP_PER_LEVEL)).toEqual({ level: 2, progress: 0, toNext: XP_PER_LEVEL });
    expect(levelFor(XP_PER_LEVEL * 2.5)).toEqual({
      level: 3,
      progress: 0.5,
      toNext: XP_PER_LEVEL / 2,
    });
    expect(levelFor(-30).level).toBe(1);
  });
});
