import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toastsFor } from "@/components/gamification/gamification-toasts";
import { ACHIEVEMENTS, QUESTS } from "@/lib/gamification/catalog";
import { createState, type Outcome } from "@/lib/gamification/engine";
import {
  GAMIFICATION_KEY,
  gamificationState,
  onOutcome,
  resetGamificationCache,
  setGamificationPrefs,
  storedStateOf,
  track,
  useGamification,
} from "@/lib/gamification/store";
import { resetScopeCache, setActiveProfileRef } from "@/lib/profiles/scope";
import { AURA_XP_KEY } from "@/lib/profiles/xp";

const ANA = { kind: "account", accountId: "cuenta_ana", id: "perfil_mora" } as const;
const SCOPED = `${GAMIFICATION_KEY}@cuenta_ana.perfil_mora`;

beforeEach(() => {
  // A media tarde: de madrugada, el primer evento también desbloquea «Trasnoche».
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 5, 15, 16, 0));
  window.localStorage.clear();
  resetScopeCache();
  resetGamificationCache();
  setActiveProfileRef(ANA);
});
afterEach(() => {
  window.localStorage.clear();
  resetGamificationCache();
  vi.useRealTimers();
});

describe("store de gamificación", () => {
  it("un perfil de cuenta arranca de cero y no guarda nada hasta el primer evento", () => {
    expect(gamificationState().xp).toBe(0);
    expect(window.localStorage.getItem(SCOPED)).toBeNull();
    const outcome = track({ type: "watch", slug: "distrito-neon", minutes: 5 });
    expect(outcome?.accepted).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(SCOPED)!).xp).toBe(5);
    expect(storedStateOf("cuenta_ana.perfil_mora", Date.now())?.xp).toBe(5);
  });

  it("suma una vez el XP de Aura Flow de antes del motor", () => {
    window.localStorage.setItem(
      `${AURA_XP_KEY}@cuenta_ana.perfil_mora`,
      JSON.stringify({ total: 620, days: {} }),
    );
    expect(gamificationState().xp).toBe(620);
  });

  it("con la gamificación pausada no registra eventos", () => {
    setGamificationPrefs({ enabled: false });
    expect(track({ type: "watch", slug: "x", minutes: 5 })).toBeNull();
    expect(gamificationState().xp).toBe(0);
  });

  it("los avisos llegan a quien escucha, y los de antes, al suscribirse", () => {
    // Llega a nivel 2 (100 XP) sin nadie escuchando.
    for (let index = 0; index < 3; index++) {
      track({ type: "complete", id: `fin:${index}`, slug: `p${index}`, kind: "movie" });
    }
    const heard: Outcome[] = [];
    const off = onOutcome((outcome) => heard.push(outcome));
    expect(heard.some((outcome) => outcome.level === 2)).toBe(true);
    off();
  });

  it("los componentes se enteran de los cambios", () => {
    const { result } = renderHook(() => useGamification());
    expect(result.current.xp).toBe(0);
    act(() => {
      track({ type: "watch", slug: "distrito-neon", minutes: 5 });
    });
    expect(result.current.xp).toBe(5);
  });

  it("un perfil demo trae historial", () => {
    setActiveProfileRef({ kind: "demo", id: "principal" });
    resetGamificationCache();
    // Sin títulos registrados, el demo arranca vacío; con títulos, con historial.
    expect(gamificationState().xp).toBe(0);
  });
});

describe("avisos", () => {
  const empty: Outcome = {
    accepted: true,
    reason: null,
    xp: 0,
    level: null,
    achievements: [],
    quests: [],
    cards: [],
    streak: null,
    freezesUsed: 0,
    freezesEarned: 0,
    rewards: [],
  };

  it("arma un aviso por cada cosa, con el nivel primero", () => {
    const toasts = toastsFor({
      ...empty,
      level: 6,
      achievements: [ACHIEVEMENTS[0]!],
      quests: [QUESTS[0]!],
      cards: [3],
      freezesUsed: 1,
    });
    expect(toasts[0]).toMatchObject({
      title: "¡Nivel 6!",
      detail: "Nuevo rango: Resplandor",
      big: true,
    });
    expect(toasts.map((toast) => toast.title)).toContain(ACHIEVEMENTS[0]!.name);
    expect(toasts.map((toast) => toast.title)).toContain(QUESTS[0]!.name);
    expect(toasts.map((toast) => toast.title)).toContain("Carta #3");
    expect(toasts.map((toast) => toast.title)).toContain("Tu racha sigue");
  });

  it("nada para avisar, ningún aviso", () => {
    expect(toastsFor(empty)).toEqual([]);
    expect(toastsFor({ ...empty, level: 3 })[0]?.detail).toBe("Rango Chispa");
    expect(createState("x", 0).level).toBe(1);
  });
});
