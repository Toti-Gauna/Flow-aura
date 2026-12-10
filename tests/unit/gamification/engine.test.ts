import { describe, expect, it } from "vitest";

import { ALBUM_SIZE } from "@/lib/collectibles";
import { DAILY_XP_CAP } from "@/lib/games/aura-flow/meta/xp";
import { demoState, DEMO_DAYS, type DemoTitle } from "@/lib/gamification/demo";
import {
  activeQuests,
  applyEvent,
  applyEvents,
  createState,
  DAILY_ACTIVITY_XP,
  DAILY_MINUTES_XP,
  FREEZE_EVERY,
  grantXp,
  isNotable,
  MAX_EVENT_AGE_MS,
  MAX_FREEZES,
  parseState,
  passTier,
  PASS_XP_PER_TIER,
  pickRicher,
  plausibleXp,
  PREMIUM_LEVEL,
  QUEST_SLOTS,
  streakStatus,
  XP_RULES,
  type GameEvent,
  type GamificationState,
} from "@/lib/gamification/engine";
import { LEVEL_TIERS, levelInfo, MAX_LEVEL, tierFor, xpForLevel } from "@/lib/gamification/levels";
import {
  addDays,
  comparePeriod,
  dayKey,
  dayStart,
  daysBetween,
  seasonOf,
  weekKey,
} from "@/lib/gamification/time";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Miércoles 9 de diciembre de 2026, 15 h (hora local). */
const NOW = new Date(2026, 11, 9, 15).getTime();

let counter = 0;
const id = () => `e${++counter}`;
const watch = (
  at: number,
  extra: Partial<Extract<GameEvent, { type: "watch" }>> = {},
): GameEvent => ({
  id: id(),
  at,
  type: "watch",
  slug: "distrito-neon",
  name: "Distrito Neón",
  minutes: 5,
  genres: ["drama"],
  ...extra,
});
const fresh = (seed = "test") => createState(seed, NOW - 30 * DAY);

/** Mira algo un día (para la racha). */
const watchOn = (state: GamificationState, at: number) => applyEvent(state, watch(at), at).state;

describe("niveles", () => {
  it("la curva arranca en 0 y crece", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    for (let level = 2; level <= MAX_LEVEL; level++) {
      expect(xpForLevel(level)).toBeGreaterThan(xpForLevel(level - 1));
      expect(xpForLevel(level) % 10).toBe(0);
    }
    expect(xpForLevel(MAX_LEVEL + 10)).toBe(xpForLevel(MAX_LEVEL));
  });

  it("levelInfo ubica el XP en su nivel y el avance hacia el siguiente", () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, into: 0, toNext: 100, progress: 0 });
    expect(levelInfo(150)).toMatchObject({ level: 2, into: 50 });
    const max = levelInfo(xpForLevel(MAX_LEVEL) + 999);
    expect(max).toMatchObject({ level: MAX_LEVEL, progress: 1, toNext: 0, span: 0 });
    expect(levelInfo(-50).level).toBe(1);
  });

  it("los rangos van de Chispa a Supernova", () => {
    expect(tierFor(1).name.es).toBe("Chispa");
    expect(tierFor(5).name.es).toBe("Chispa");
    expect(tierFor(6).name).toEqual({ es: "Resplandor", en: "Glow" });
    expect(tierFor(MAX_LEVEL).name.es).toBe("Supernova");
    expect(LEVEL_TIERS.map((tier) => tier.from)).toEqual([1, 6, 13, 23, 35, 50]);
  });
});

describe("calendario", () => {
  it("días, semanas ISO y temporadas de 90 días", () => {
    expect(dayKey(NOW)).toBe("2026-12-09");
    expect(dayStart("2026-12-09")).toBe(new Date(2026, 11, 9).getTime());
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(weekKey(new Date(2026, 11, 9))).toBe("2026-W50");
    // El 1 de enero de 2027 es viernes: todavía es la semana 53 de 2026.
    expect(weekKey(new Date(2027, 0, 1))).toBe("2026-W53");
    expect(seasonOf(new Date(2026, 10, 1))).toMatchObject({ key: "s1", start: "2026-11-01" });
    expect(seasonOf(new Date(2027, 0, 29)).key).toBe("s1");
    expect(seasonOf(new Date(2027, 0, 30))).toMatchObject({ key: "s2", start: "2027-01-30" });
    expect(seasonOf(new Date(2027, 0, 29)).daysLeft).toBe(1);
    expect(comparePeriod("s2", "s10")).toBeLessThan(0);
    expect(comparePeriod("2026-W50", "2026-W49")).toBeGreaterThan(0);
  });
});

describe("eventos", () => {
  it("mirar suma minutos, XP, géneros, día activo y racha", () => {
    const { state, outcome } = applyEvent(fresh(), watch(NOW));
    expect(outcome).toMatchObject({ accepted: true, reason: null, xp: 5, streak: 1 });
    expect(state.metrics.minutes_watched).toBe(5);
    expect(state.genres).toEqual(["drama"]);
    expect(state.day.days).toEqual(["2026-12-09"]);
    expect(state.year).toMatchObject({ year: 2026, minutes: 5, days: 1 });
    expect(state.year?.titles["distrito-neon"]).toEqual({ name: "Distrito Neón", minutes: 5 });
  });

  it("el mismo evento no suma dos veces y el estado original no cambia", () => {
    const base = fresh();
    const event = watch(NOW);
    const first = applyEvent(base, event);
    const again = applyEvent(first.state, event);
    expect(again.outcome).toMatchObject({ accepted: false, reason: "duplicate", xp: 0 });
    expect(again.state).toBe(first.state);
    expect(base.xp).toBe(0);
  });

  it("rechaza fechas imposibles y valores fuera de rango", () => {
    const base = fresh();
    expect(applyEvent(base, watch(NOW + HOUR), NOW).outcome.reason).toBe("invalid");
    expect(applyEvent(base, watch(NOW - MAX_EVENT_AGE_MS - 1), NOW).outcome.reason).toBe("invalid");
    expect(applyEvent(base, watch(NOW, { minutes: 11 })).outcome.reason).toBe("invalid");
    expect(applyEvent(base, watch(NOW, { minutes: 0 })).outcome.reason).toBe("invalid");
    expect(
      applyEvent(base, { id: id(), at: NOW, type: "aura-flow", rounds: 3, xp: DAILY_XP_CAP + 1 })
        .outcome.reason,
    ).toBe("invalid");
    expect(applyEvent(base, { id: "", at: NOW, type: "visit" }).outcome.reason).toBe("invalid");
  });

  it("el XP de minutos y el de actividad tienen tope por día", () => {
    const events = Array.from({ length: 80 }, (_, i) => watch(NOW + i * 1000, { minutes: 10 }));
    const { state } = applyEvents(fresh(), events, NOW + HOUR);
    expect(state.metrics.minutes_watched).toBe(800);
    expect(state.day.metrics.xp_minutes).toBe(DAILY_MINUTES_XP);
    // Con los minutos topeados, las películas siguen sumando hasta el tope de actividad.
    const movies = Array.from({ length: 20 }, (_, i): GameEvent => ({
      id: id(),
      at: NOW + 2 * HOUR + i,
      type: "complete",
      slug: `peli-${i}`,
      kind: "movie",
    }));
    const after = applyEvents(state, movies, NOW + 3 * HOUR).state;
    expect(after.day.metrics.xp_activity).toBe(DAILY_ACTIVITY_XP);
    expect(after.metrics.movies_watched).toBe(20);
  });

  it("cada tipo de evento tiene un tope de cantidad por día", () => {
    const parties = Array.from({ length: 8 }, (_, i): GameEvent => ({
      id: id(),
      at: NOW + i,
      type: "party",
      host: false,
    }));
    const { outcomes } = applyEvents(fresh(), parties, NOW + 10);
    expect(outcomes.filter((outcome) => outcome.reason === "capped")).toHaveLength(2);
  });

  it("calificar, el tráiler y Mi Lista cuentan una vez por título (el tráiler, por día)", () => {
    const base = fresh();
    const events: GameEvent[] = [
      { id: id(), at: NOW, type: "rate", slug: "a" },
      { id: id(), at: NOW + 1, type: "rate", slug: "a" },
      { id: id(), at: NOW + 2, type: "trailer", slug: "a" },
      { id: id(), at: NOW + 3, type: "trailer", slug: "a" },
      { id: id(), at: NOW + DAY, type: "trailer", slug: "a" },
      { id: id(), at: NOW + 4, type: "list", slug: "a", size: 3 },
      { id: id(), at: NOW + 5, type: "list", slug: "a", size: 4 },
    ];
    const { state } = applyEvents(base, events, NOW + DAY);
    expect(state.metrics.ratings_given).toBe(1);
    expect(state.metrics.trailers_watched).toBe(2);
    expect(state.metrics.list_items_added).toBe(1);
    expect(state.metrics.list_items).toBe(4);
  });

  it("Aura Flow suma su XP con el tope diario propio", () => {
    const rounds = Array.from({ length: 3 }, (_, i): GameEvent => ({
      id: id(),
      at: NOW + i,
      type: "aura-flow",
      rounds: 4,
      xp: 200,
    }));
    const { state } = applyEvents(fresh(), rounds, NOW + 10);
    expect(state.day.metrics.xp_aura_flow).toBe(DAILY_XP_CAP);
    expect(state.metrics.aura_flow_rounds).toBe(12);
  });

  it("isNotable distingue lo que merece aviso", () => {
    const { outcome } = applyEvent(fresh(), watch(NOW));
    expect(isNotable({ ...outcome, achievements: [], quests: [], level: null })).toBe(false);
    expect(isNotable({ ...outcome, level: 2 })).toBe(true);
  });
});

describe("racha", () => {
  it("días seguidos la alargan; un día sin actividad la corta", () => {
    let state = fresh();
    for (let day = 0; day < 3; day++) state = watchOn(state, NOW + day * DAY);
    expect(state.streak).toMatchObject({ current: 3, best: 3 });
    expect(streakStatus(state, NOW + 2 * DAY).status).toBe("done-today");
    expect(streakStatus(state, NOW + 3 * DAY).status).toBe("pending");
    expect(streakStatus(state, NOW + 5 * DAY).status).toBe("broken");
    state = watchOn(state, NOW + 5 * DAY);
    expect(state.streak).toMatchObject({ current: 1, best: 3 });
  });

  it("cada 7 días se gana un congelador (hasta 2) y salva un día perdido", () => {
    let state = fresh();
    for (let day = 0; day < FREEZE_EVERY; day++) state = watchOn(state, NOW + day * DAY);
    expect(state.streak.freezes).toBe(1);
    // Se saltea un día: el congelador lo cubre.
    expect(streakStatus(state, NOW + (FREEZE_EVERY + 1) * DAY)).toMatchObject({
      status: "frozen",
      freezesNeeded: 1,
    });
    const { state: saved, outcome } = applyEvent(state, watch(NOW + (FREEZE_EVERY + 1) * DAY));
    expect(outcome.freezesUsed).toBe(1);
    expect(saved.streak).toMatchObject({ current: FREEZE_EVERY + 1, freezes: 0 });

    let long = fresh();
    for (let day = 0; day < FREEZE_EVERY * 4; day++) long = watchOn(long, NOW + day * DAY);
    expect(long.streak.freezes).toBe(MAX_FREEZES);
  });

  it("visitar no cuenta para la racha", () => {
    const { state } = applyEvent(fresh(), { id: id(), at: NOW, type: "visit" });
    expect(state.streak.current).toBe(0);
  });
});

describe("misiones, logros, pase y cartas", () => {
  it("las misiones rotan por perfil y período, con la cantidad de cada cadencia", () => {
    const a = activeQuests({ seed: "a" }, NOW);
    expect(a.daily).toHaveLength(QUEST_SLOTS.DAILY);
    expect(a.weekly).toHaveLength(QUEST_SLOTS.WEEKLY);
    expect(a.seasonal).toHaveLength(QUEST_SLOTS.SEASONAL);
    expect(activeQuests({ seed: "a" }, NOW + HOUR)).toEqual(a);
    const tomorrow = activeQuests({ seed: "a" }, NOW + DAY);
    const others = ["b", "c", "d", "e"].map((seed) => activeQuests({ seed }, NOW).daily);
    expect([tomorrow.daily, ...others].some((daily) => daily[0]?.key !== a.daily[0]?.key)).toBe(
      true,
    );
  });

  it("subir de nivel se registra y los logros dan XP una sola vez", () => {
    const { state, outcome } = grantXp(fresh(), xpForLevel(5), NOW);
    expect(outcome.level).toBeGreaterThanOrEqual(5);
    expect(state.log.some((entry) => entry.kind === "level" && entry.ref === "5")).toBe(true);
    // Nivel 5: primera carta por nivel.
    expect(state.cards.length).toBeGreaterThanOrEqual(1);
    const unlocked = Object.keys(state.achievements).length;
    const again = grantXp(state, 0, NOW + 1).state;
    expect(Object.keys(again.achievements)).toHaveLength(unlocked);
  });

  it("el pase avanza con el XP de temporada y el carril Aura+ pide nivel", () => {
    let state = fresh();
    const movies = Array.from({ length: 12 }, (_, i): GameEvent => ({
      id: id(),
      at: NOW + i,
      type: "complete",
      slug: `p${i}`,
      kind: "movie",
    }));
    state = applyEvents(state, movies, NOW + 20).state;
    const seasonXp = state.season.metrics.xp ?? 0;
    expect(seasonXp).toBeGreaterThanOrEqual(movies.length * XP_RULES.movie);
    expect(passTier(state)).toBe(Math.floor(seasonXp / PASS_XP_PER_TIER));
    if (state.level < PREMIUM_LEVEL) expect(state.pass.premium).toEqual([]);
  });

  it("las cartas del álbum no se repiten y salen de la semilla del perfil", () => {
    const a = grantXp(fresh("uno"), xpForLevel(30), NOW).state;
    const b = grantXp(fresh("uno"), xpForLevel(30), NOW).state;
    expect(a.cards).toEqual(b.cards);
    expect(new Set(a.cards).size).toBe(a.cards.length);
    expect(a.cards.every((n) => n >= 1 && n <= ALBUM_SIZE)).toBe(true);
  });
});

describe("guardado y sincronización", () => {
  it("parseState valida, recalcula el nivel y recorta el XP", () => {
    const { state } = applyEvent(fresh(), watch(NOW));
    const parsed = parseState(JSON.parse(JSON.stringify({ ...state, level: 40 })), NOW);
    expect(parsed?.level).toBe(levelInfo(state.xp).level);
    expect(parsed?.metrics).toEqual(state.metrics);
    expect(parseState({ ...state, xp: 1_000_000 }, NOW, { maxXp: 500 })?.xp).toBe(500);
    expect(parseState({ v: 2 }, NOW)).toBeNull();
    expect(parseState("basura", NOW)).toBeNull();
    const dirty = parseState(
      { ...state, cards: [1, 1, 99, -3, "x"], streak: { current: 3, best: 1, freezes: 9 } },
      NOW,
    );
    expect(dirty?.cards).toEqual([1]);
    expect(dirty?.streak).toMatchObject({ best: 3, freezes: MAX_FREEZES });
  });

  it("plausibleXp crece con los días de vida del perfil", () => {
    expect(plausibleXp(NOW, NOW)).toBeGreaterThan(0);
    expect(plausibleXp(NOW - 10 * DAY, NOW)).toBeGreaterThan(plausibleXp(NOW - DAY, NOW));
  });

  it("pickRicher se queda con la copia con más progreso", () => {
    const little = applyEvent(fresh(), watch(NOW)).state;
    const more = applyEvent(little, watch(NOW + 1000)).state;
    expect(pickRicher(more, little, NOW)).toBe("mine");
    expect(pickRicher(little, more, NOW)).toBe("theirs");
    expect(pickRicher("roto", little, NOW)).toBe("theirs");
    expect(pickRicher(little, null, NOW)).toBe("mine");
  });
});

describe("historial demo", () => {
  const titles: DemoTitle[] = Array.from({ length: 16 }, (_, i) => ({
    slug: `t${i}`,
    name: `Título ${i}`,
    type: i % 3 === 0 ? "movie" : "series",
    genres:
      [["drama", "comedia"], ["accion"], ["documental"], ["terror"], ["animacion"]][i % 5] ?? [],
  }));

  it("es determinista y deja un perfil con progreso creíble", () => {
    const a = demoState("principal", NOW, titles);
    const b = demoState("principal", NOW, titles);
    expect(a).toEqual(b);
    expect(a.level).toBeGreaterThan(5);
    expect(a.level).toBeLessThan(30);
    expect(a.streak.current).toBeGreaterThanOrEqual(12);
    expect(a.cards.length).toBeLessThan(ALBUM_SIZE);
    expect(a.year?.days).toBeLessThanOrEqual(DEMO_DAYS);
    expect(streakStatus(a, NOW).status).toBe("pending");
  });

  it("sin títulos no inventa historial", () => {
    expect(demoState("principal", NOW, []).xp).toBe(0);
  });
});
