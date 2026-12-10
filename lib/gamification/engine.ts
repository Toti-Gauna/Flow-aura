import { ALBUM_SIZE, rarityFor, type Rarity as CardRarity } from "@/lib/collectibles/deck";
import { createRandom, hashString } from "@/lib/content/mock/random";
import { DAILY_XP_CAP } from "@/lib/games/aura-flow/meta/xp";

import {
  ACHIEVEMENTS,
  QUESTS,
  SEASON_PASS_REWARDS,
  type AchievementDef,
  type QuestCadence,
  type QuestDef,
  type SeasonPassRewardDef,
} from "./catalog";
import { levelInfo } from "./levels";
import { comparePeriod, dayKey, daysBetween, seasonOf, weekKey } from "./time";

/**
 * Motor de gamificación: eventos → métricas → XP, niveles, logros, misiones, racha, pase de
 * temporada y cartas. Es puro (estado viejo + evento → estado nuevo + lo que pasó), así corre
 * igual en el navegador, en los tests y en el servidor.
 *
 * - **Idempotente:** cada evento trae un `id`; uno repetido no suma. Además, lo que cuenta una
 *   sola vez (calificar un título, el tráiler del día) se deduplica por su propia clave.
 * - **Topes y anti-trampa:** fechas razonables (nada del futuro ni de hace más de una semana),
 *   valores acotados, topes diarios por tipo de evento y de XP por actividad. Las misiones,
 *   los logros y el pase no tienen tope: dependen de métricas que ya lo tienen.
 */

/* ── Eventos ──────────────────────────────────────────────────────────────────────────── */

interface EventBase {
  /** Único por evento: el mismo id no suma dos veces. */
  id: string;
  /** ms (Date.now) */
  at: number;
}

export type GameEvent = EventBase &
  (
    | {
        /** Minutos mirados (de a 1 a 10). */
        type: "watch";
        slug: string;
        name?: string;
        minutes: number;
        live?: boolean;
        genres?: readonly string[];
        /** Desde la app de TV. */
        tv?: boolean;
        /** Retomado desde "Seguir viendo" o el progreso guardado. */
        resumed?: boolean;
        /** Elegido desde la búsqueda. */
        fromSearch?: boolean;
      }
    | {
        type: "complete";
        slug: string;
        kind: "movie" | "episode";
        genres?: readonly string[];
        /** Último episodio de una temporada. */
        seasonFinale?: boolean;
      }
    | { type: "trailer"; slug: string }
    | {
        /** Agregó un título a Mi Lista; `size` es cuántos quedan. */
        type: "list";
        slug: string;
        size: number;
      }
    | { type: "rate"; slug: string }
    | { type: "aura-flow"; rounds: number; xp: number }
    | { type: "party"; host: boolean }
    | { type: "visit"; tv?: boolean }
  );

export type GameEventType = GameEvent["type"];

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** Un evento sin `id` ni `at` (los completa quien lo registra). */
export type EventInput = DistributiveOmit<GameEvent, "id" | "at"> & { id?: string; at?: number };

/* ── Estado ───────────────────────────────────────────────────────────────────────────── */

export interface Period {
  key: string;
  metrics: Record<string, number>;
  /** Géneros distintos del período. */
  genres: string[];
  /** Días con actividad. */
  days: string[];
  /** Misiones cumplidas. */
  done: string[];
}

export interface Streak {
  current: number;
  best: number;
  /** Último día con actividad (`AAAA-MM-DD`). */
  last: string | null;
  /** Congeladores: cubren un día sin actividad cada uno. */
  freezes: number;
}

export interface YearStats {
  year: number;
  minutes: number;
  liveMinutes: number;
  episodes: number;
  movies: number;
  /** Días con actividad. */
  days: number;
  rounds: number;
  parties: number;
  ratings: number;
  /** Minutos por título (los 16 más vistos). */
  titles: Record<string, { name: string; minutes: number }>;
  /** Minutos por género. */
  genres: Record<string, number>;
  /** Minutos por hora del día (24). */
  hours: number[];
  /** Minutos por mes (12). */
  months: number[];
  lastDay: string | null;
}

export type LogKind = "level" | "achievement" | "quest" | "card" | "streak" | "freeze" | "pass";

/**
 * Una línea de la actividad. Guarda el dato del evento, no el texto, así se muestra en el
 * idioma de la pantalla (`logText` en la UI): la clave del logro o la misión, el nivel, el
 * número de carta, los días de racha, `earned`/`used:N` para los congeladores,
 * `tier:premium|free` para el pase y `week` cuando se completa la semana.
 */
export interface LogEntry {
  at: number;
  kind: LogKind;
  ref: string;
  xp: number;
}

/** `ref` de la línea que se agrega al completar todas las misiones de la semana. */
export const WEEK_COMPLETE = "week";

export interface GamificationState {
  v: 1;
  /** Semilla de la rotación de misiones y de las cartas que tocan. */
  seed: string;
  createdAt: number;
  xp: number;
  level: number;
  /** Métricas de toda la vida. */
  metrics: Record<string, number>;
  genres: string[];
  day: Period;
  week: Period;
  season: Period;
  streak: Streak;
  /** Logro → cuándo se desbloqueó (ms). */
  achievements: Record<string, number>;
  /** Números del álbum de la temporada (1 a `ALBUM_SIZE`). */
  cards: number[];
  pass: { season: string; free: number[]; premium: number[] };
  /** Cosméticos del pase (nombres). */
  unlocks: string[];
  /** Misiones diarias cumplidas en total (cada 3, una carta). */
  dailyDone: number;
  lastVisit: string | null;
  /** Ids de eventos ya contados (hash), los últimos `SEEN_MAX`. */
  seen: string[];
  log: LogEntry[];
  year: YearStats | null;
  lastYear: YearStats | null;
}

/* ── Reglas ───────────────────────────────────────────────────────────────────────────── */

export const XP_RULES = {
  minute: 1,
  episode: 10,
  movie: 40,
  trailer: 3,
  list: 2,
  rate: 5,
  partyJoin: 25,
  partyHost: 40,
  /** Carta repetida con el álbum completo. */
  duplicateCard: 50,
} as const;

/** Tope diario del XP de actividad (sin contar misiones, logros, pase ni Aura Flow). */
export const DAILY_ACTIVITY_XP = 600;
/** De eso, cuánto puede venir de minutos mirados. */
export const DAILY_MINUTES_XP = 240;
/** Cuántos eventos de cada tipo cuentan por día. */
export const DAILY_EVENT_CAP: Record<GameEventType, number> = {
  watch: 960,
  complete: 40,
  trailer: 20,
  list: 30,
  rate: 40,
  "aura-flow": 40,
  party: 6,
  visit: 50,
};
/** Hasta una semana atrás (cola sin conexión) y 5 minutos adelante (relojes desfasados). */
export const MAX_EVENT_AGE_MS = 8 * 86_400_000;
export const MAX_EVENT_SKEW_MS = 5 * 60_000;
export const MAX_FREEZES = 2;
/** Cada cuántos días de racha se gana un congelador. */
export const FREEZE_EVERY = 7;
/** XP de temporada por nivel del pase. */
export const PASS_XP_PER_TIER = 500;
export const PASS_TIERS = 50;
/** El carril Aura+ del pase se habilita en este nivel. */
export const PREMIUM_LEVEL = 10;
export const QUEST_SLOTS: Record<QuestCadence, number> = { DAILY: 3, WEEKLY: 4, SEASONAL: 4 };
/** Techo de XP plausible por día de vida del perfil (lo usa el servidor). */
export const MAX_XP_PER_DAY = 4000;

const SEEN_MAX = 1500;
const LOG_MAX = 40;
const GENRES_MAX = 40;
const YEAR_TITLES_MAX = 16;
const CARD_WEIGHT: Record<CardRarity, number> = { legendaria: 1, epica: 3, rara: 6, comun: 10 };
/**
 * De dónde salen las cartas: cada 5 niveles, los logros épicos o legendarios, la semana completa
 * (todas las misiones semanales), cada misión de temporada, cada 6 misiones diarias y las
 * cartas del pase.
 */
const CARD_LEVEL_EVERY = 5;
const CARD_DAILY_EVERY = 6;

/* ── Resultado ────────────────────────────────────────────────────────────────────────── */

export type RejectReason = "invalid" | "duplicate" | "capped";

export interface Outcome {
  accepted: boolean;
  reason: RejectReason | null;
  /** XP sumado en total (actividad + misiones + logros + pase). */
  xp: number;
  /** Nivel nuevo si subió. */
  level: number | null;
  achievements: AchievementDef[];
  quests: QuestDef[];
  /** Cartas conseguidas (números del álbum). */
  cards: number[];
  /** Racha nueva si cambió. */
  streak: number | null;
  freezesUsed: number;
  freezesEarned: number;
  rewards: SeasonPassRewardDef[];
}

export interface Applied {
  state: GamificationState;
  outcome: Outcome;
}

function emptyOutcome(accepted: boolean, reason: RejectReason | null = null): Outcome {
  return {
    accepted,
    reason,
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
}

/** ¿Pasó algo que valga un aviso? */
export function isNotable(outcome: Outcome): boolean {
  return (
    outcome.level !== null ||
    outcome.achievements.length > 0 ||
    outcome.quests.length > 0 ||
    outcome.cards.length > 0 ||
    outcome.rewards.length > 0 ||
    outcome.freezesEarned > 0 ||
    outcome.freezesUsed > 0
  );
}

/* ── Estado inicial ───────────────────────────────────────────────────────────────────── */

function emptyPeriod(key: string): Period {
  return { key, metrics: {}, genres: [], days: [], done: [] };
}

export function createState(seed: string, now: number): GamificationState {
  return {
    v: 1,
    seed,
    createdAt: now,
    xp: 0,
    level: 1,
    metrics: {},
    genres: [],
    day: emptyPeriod(dayKey(now)),
    week: emptyPeriod(weekKey(now)),
    season: emptyPeriod(seasonOf(now).key),
    streak: { current: 0, best: 0, last: null, freezes: 0 },
    achievements: {},
    cards: [],
    pass: { season: seasonOf(now).key, free: [], premium: [] },
    unlocks: [],
    dailyDone: 0,
    lastVisit: null,
    seen: [],
    log: [],
    year: null,
    lastYear: null,
  };
}

const clone = (state: GamificationState): GamificationState =>
  JSON.parse(JSON.stringify(state)) as GamificationState;

/* ── Validación de eventos ────────────────────────────────────────────────────────────── */

const isText = (value: unknown, max = 120): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= max;

const isInt = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

export function isValidEvent(event: GameEvent, now: number): boolean {
  if (!isText(event.id, 200) || typeof event.at !== "number" || !Number.isFinite(event.at)) {
    return false;
  }
  if (event.at > now + MAX_EVENT_SKEW_MS || event.at < now - MAX_EVENT_AGE_MS) return false;
  const genresOk = (genres: readonly string[] | undefined) =>
    genres === undefined ||
    (Array.isArray(genres) && genres.length <= 8 && genres.every((genre) => isText(genre, 40)));
  switch (event.type) {
    case "watch":
      return (
        isText(event.slug) &&
        isInt(event.minutes, 1, 10) &&
        (event.name === undefined || isText(event.name, 160)) &&
        genresOk(event.genres)
      );
    case "complete":
      return (
        isText(event.slug) &&
        (event.kind === "movie" || event.kind === "episode") &&
        genresOk(event.genres)
      );
    case "trailer":
    case "rate":
      return isText(event.slug);
    case "list":
      return isText(event.slug) && isInt(event.size, 0, 5000);
    case "aura-flow":
      return isInt(event.rounds, 1, 20) && isInt(event.xp, 0, DAILY_XP_CAP);
    case "party":
      return typeof event.host === "boolean";
    case "visit":
      return true;
    default:
      return false;
  }
}

/* ── Contadores ───────────────────────────────────────────────────────────────────────── */

const periodKeys = (at: number) => ({
  day: dayKey(at),
  week: weekKey(at),
  season: seasonOf(at).key,
});

type PeriodName = "day" | "week" | "season";
const PERIODS: readonly PeriodName[] = ["day", "week", "season"];
const CADENCE_PERIOD: Record<QuestCadence, PeriodName> = {
  DAILY: "day",
  WEEKLY: "week",
  SEASONAL: "season",
};

/** Pasa a los períodos de `at` si son más nuevos (los eventos viejos no los reabren). */
function roll(state: GamificationState, at: number): void {
  const keys = periodKeys(at);
  for (const name of PERIODS) {
    if (comparePeriod(keys[name], state[name].key) > 0) state[name] = emptyPeriod(keys[name]);
  }
  if (state.pass.season !== state.season.key) {
    state.pass = { season: state.season.key, free: [], premium: [] };
  }
}

/** Períodos (día, semana, temporada) a los que pertenece `at`. */
function periodsAt(state: GamificationState, at: number): Period[] {
  const keys = periodKeys(at);
  return PERIODS.filter((name) => state[name].key === keys[name]).map((name) => state[name]);
}

function bump(state: GamificationState, at: number, metric: string, amount = 1): void {
  state.metrics[metric] = (state.metrics[metric] ?? 0) + amount;
  for (const period of periodsAt(state, at)) {
    period.metrics[metric] = (period.metrics[metric] ?? 0) + amount;
  }
}

function raise(record: Record<string, number>, metric: string, value: number): void {
  if (value > (record[metric] ?? 0)) record[metric] = value;
}

function dayCount(state: GamificationState, at: number, metric: string): number {
  return state.day.key === dayKey(at) ? (state.day.metrics[metric] ?? 0) : 0;
}

/** Marca una clave como contada; `false` si ya lo estaba. */
function once(state: GamificationState, key: string): boolean {
  const hash = hashString(key).toString(36);
  if (state.seen.includes(hash)) return false;
  state.seen.push(hash);
  if (state.seen.length > SEEN_MAX) state.seen.splice(0, state.seen.length - SEEN_MAX);
  return true;
}

function log(state: GamificationState, entry: LogEntry): void {
  state.log.unshift(entry);
  if (state.log.length > LOG_MAX) state.log.length = LOG_MAX;
}

/** Suma XP (y XP de temporada si corresponde). */
function grant(
  state: GamificationState,
  outcome: Outcome,
  at: number,
  xp: number,
  { season = true }: { season?: boolean } = {},
): void {
  if (xp <= 0) return;
  state.xp += xp;
  outcome.xp += xp;
  if (season && state.season.key === seasonOf(at).key) {
    state.season.metrics.xp = (state.season.metrics.xp ?? 0) + xp;
  }
}

/** XP de actividad con los topes diarios. */
function grantActivity(
  state: GamificationState,
  outcome: Outcome,
  at: number,
  xp: number,
  bucket?: string,
): void {
  let award = Math.max(0, DAILY_ACTIVITY_XP - dayCount(state, at, "xp_activity"));
  if (bucket === "minutes") {
    award = Math.min(award, Math.max(0, DAILY_MINUTES_XP - dayCount(state, at, "xp_minutes")));
  }
  award = Math.min(award, xp);
  if (award <= 0) return;
  bump(state, at, "xp_activity", award);
  if (bucket === "minutes") bump(state, at, "xp_minutes", award);
  grant(state, outcome, at, award);
}

function addGenres(state: GamificationState, at: number, genres: readonly string[]): boolean {
  let fresh = false;
  for (const genre of genres) {
    if (!state.genres.includes(genre) && state.genres.length < GENRES_MAX) {
      state.genres.push(genre);
    }
    if (state.week.key === weekKey(at) && !state.week.genres.includes(genre)) fresh = true;
    for (const period of periodsAt(state, at)) {
      if (!period.genres.includes(genre) && period.genres.length < GENRES_MAX) {
        period.genres.push(genre);
      }
    }
  }
  return fresh;
}

function markDay(state: GamificationState, at: number): void {
  const today = dayKey(at);
  for (const period of periodsAt(state, at)) {
    if (!period.days.includes(today)) period.days.push(today);
  }
  if (!state.lastVisit || today > state.lastVisit) {
    state.lastVisit = today;
    state.metrics.active_days = (state.metrics.active_days ?? 0) + 1;
  }
}

/* ── Racha ────────────────────────────────────────────────────────────────────────────── */

function touchStreak(state: GamificationState, outcome: Outcome, at: number): void {
  const today = dayKey(at);
  const streak = state.streak;
  if (streak.last) {
    const gap = daysBetween(streak.last, today);
    if (gap <= 0) return;
    const missed = gap - 1;
    if (missed === 0) {
      streak.current += 1;
    } else if (missed <= streak.freezes) {
      streak.freezes -= missed;
      streak.current += 1;
      outcome.freezesUsed += missed;
      log(state, {
        at,
        kind: "freeze",
        ref: `used:${missed}`,
        xp: 0,
      });
    } else {
      streak.current = 1;
    }
  } else {
    streak.current = 1;
  }
  streak.last = today;
  streak.best = Math.max(streak.best, streak.current);
  outcome.streak = streak.current;
  if (state.season.key === seasonOf(at).key) {
    raise(state.season.metrics, "streak_days", streak.current);
  }
  if (streak.current % FREEZE_EVERY === 0 && streak.freezes < MAX_FREEZES) {
    streak.freezes += 1;
    outcome.freezesEarned += 1;
    log(state, { at, kind: "freeze", ref: "earned", xp: 0 });
  }
  if (streak.current > 1 && streak.current % FREEZE_EVERY === 0) {
    log(state, { at, kind: "streak", ref: String(streak.current), xp: 0 });
  }
}

export type StreakStatus = "none" | "done-today" | "pending" | "frozen" | "broken";

/** Cómo está la racha hoy, sin modificarla. */
export function streakStatus(
  state: GamificationState,
  now: number,
): { days: number; status: StreakStatus; freezes: number; freezesNeeded: number } {
  const { streak } = state;
  if (!streak.last) return { days: 0, status: "none", freezes: streak.freezes, freezesNeeded: 0 };
  const gap = daysBetween(streak.last, dayKey(now));
  if (gap <= 0) {
    return {
      days: streak.current,
      status: "done-today",
      freezes: streak.freezes,
      freezesNeeded: 0,
    };
  }
  if (gap === 1) {
    return { days: streak.current, status: "pending", freezes: streak.freezes, freezesNeeded: 0 };
  }
  const missed = gap - 1;
  if (missed <= streak.freezes) {
    return {
      days: streak.current,
      status: "frozen",
      freezes: streak.freezes,
      freezesNeeded: missed,
    };
  }
  return { days: 0, status: "broken", freezes: streak.freezes, freezesNeeded: missed };
}

/* ── Año (para el Wrapped) ────────────────────────────────────────────────────────────── */

function emptyYear(year: number): YearStats {
  return {
    year,
    minutes: 0,
    liveMinutes: 0,
    episodes: 0,
    movies: 0,
    days: 0,
    rounds: 0,
    parties: 0,
    ratings: 0,
    titles: {},
    genres: {},
    hours: Array.from({ length: 24 }, () => 0),
    months: Array.from({ length: 12 }, () => 0),
    lastDay: null,
  };
}

function yearFor(state: GamificationState, at: number): YearStats | null {
  const year = new Date(at).getFullYear();
  if (!state.year || year > state.year.year) {
    if (state.year) state.lastYear = state.year;
    state.year = emptyYear(year);
  }
  if (state.year.year === year) return state.year;
  return state.lastYear?.year === year ? state.lastYear : null;
}

function trackYear(state: GamificationState, event: GameEvent): void {
  const stats = yearFor(state, event.at);
  if (!stats) return;
  const date = new Date(event.at);
  const today = dayKey(event.at);
  if (stats.lastDay !== today && event.type !== "visit") {
    stats.lastDay = today;
    stats.days += 1;
  }
  switch (event.type) {
    case "watch": {
      if (event.live) stats.liveMinutes += event.minutes;
      else stats.minutes += event.minutes;
      stats.hours[date.getHours()] = (stats.hours[date.getHours()] ?? 0) + event.minutes;
      stats.months[date.getMonth()] = (stats.months[date.getMonth()] ?? 0) + event.minutes;
      if (event.live) break;
      const current = stats.titles[event.slug];
      stats.titles[event.slug] = {
        name: event.name ?? current?.name ?? event.slug,
        minutes: (current?.minutes ?? 0) + event.minutes,
      };
      const ranked = Object.entries(stats.titles).sort(([, a], [, b]) => b.minutes - a.minutes);
      if (ranked.length > YEAR_TITLES_MAX) {
        stats.titles = Object.fromEntries(ranked.slice(0, YEAR_TITLES_MAX));
      }
      for (const genre of event.genres ?? []) {
        stats.genres[genre] = (stats.genres[genre] ?? 0) + event.minutes;
      }
      break;
    }
    case "complete":
      if (event.kind === "movie") stats.movies += 1;
      else stats.episodes += 1;
      break;
    case "rate":
      stats.ratings += 1;
      break;
    case "aura-flow":
      stats.rounds += event.rounds;
      break;
    case "party":
      stats.parties += 1;
      break;
    default:
      break;
  }
}

/* ── Cartas ───────────────────────────────────────────────────────────────────────────── */

function dropCard(state: GamificationState, outcome: Outcome, at: number, source: string): void {
  const missing = Array.from({ length: ALBUM_SIZE }, (_, i) => i + 1).filter(
    (number) => !state.cards.includes(number),
  );
  if (missing.length === 0) {
    grant(state, outcome, at, XP_RULES.duplicateCard, { season: false });
    return;
  }
  const random = createRandom(`${state.seed}:carta:${source}`);
  const total = missing.reduce((sum, number) => sum + CARD_WEIGHT[rarityFor(number - 1)], 0);
  let roll = random.next() * total;
  let picked = missing[missing.length - 1] as number;
  for (const number of missing) {
    roll -= CARD_WEIGHT[rarityFor(number - 1)];
    if (roll < 0) {
      picked = number;
      break;
    }
  }
  state.cards.push(picked);
  outcome.cards.push(picked);
  for (const period of periodsAt(state, at)) {
    period.metrics.cards_collected = (period.metrics.cards_collected ?? 0) + 1;
  }
  log(state, { at, kind: "card", ref: String(picked), xp: 0 });
}

/* ── Logros, misiones y pase ──────────────────────────────────────────────────────────── */

/** Valor de una métrica para los logros (toda la vida). */
export function metricValue(state: GamificationState, metric: string): number {
  switch (metric) {
    case "genres_explored":
      return state.genres.length;
    case "streak_days":
      return state.streak.best;
    case "level_reached":
      return state.level;
    case "cards_collected":
      return state.cards.length;
    default:
      return state.metrics[metric] ?? 0;
  }
}

/** Valor de una métrica dentro del período de una misión. */
export function questValue(period: Period, metric: string): number {
  switch (metric) {
    case "genres_explored":
      return period.genres.length;
    case "active_days":
      return period.days.length;
    default:
      return period.metrics[metric] ?? 0;
  }
}

export interface ActiveQuests {
  daily: QuestDef[];
  weekly: QuestDef[];
  seasonal: QuestDef[];
}

function rotate(cadence: QuestCadence, seed: string): QuestDef[] {
  const pool = QUESTS.filter((quest) => quest.cadence === cadence);
  return createRandom(seed).shuffle(pool).slice(0, QUEST_SLOTS[cadence]);
}

/** Misiones del día, la semana y la temporada (rotan según el perfil y la fecha). */
export function activeQuests(state: Pick<GamificationState, "seed">, at: number): ActiveQuests {
  const keys = periodKeys(at);
  return {
    daily: rotate("DAILY", `${state.seed}:${keys.day}`),
    weekly: rotate("WEEKLY", `${state.seed}:${keys.week}`),
    seasonal: rotate("SEASONAL", `${state.seed}:${keys.season}`),
  };
}

export function passTier(state: GamificationState): number {
  return Math.min(PASS_TIERS, Math.floor((state.season.metrics.xp ?? 0) / PASS_XP_PER_TIER));
}

function settle(state: GamificationState, outcome: Outcome, at: number): void {
  for (let guard = 0; guard < 12; guard++) {
    let changed = false;

    const { level } = levelInfo(state.xp);
    if (level > state.level) {
      for (let next = state.level + 1; next <= level; next++) {
        log(state, { at, kind: "level", ref: String(next), xp: 0 });
        if (next % CARD_LEVEL_EVERY === 0) dropCard(state, outcome, at, `nivel:${next}`);
      }
      state.level = level;
      outcome.level = level;
      changed = true;
    }

    for (const achievement of ACHIEVEMENTS) {
      if (state.achievements[achievement.key] !== undefined) continue;
      if (metricValue(state, achievement.metric) < achievement.threshold) continue;
      state.achievements[achievement.key] = at;
      outcome.achievements.push(achievement);
      bump(state, at, "achievements_unlocked");
      log(state, { at, kind: "achievement", ref: achievement.key, xp: achievement.xp });
      grant(state, outcome, at, achievement.xp);
      if (achievement.rarity === "EPIC" || achievement.rarity === "LEGENDARY") {
        dropCard(state, outcome, at, `logro:${achievement.key}`);
      }
      changed = true;
    }

    const quests = activeQuests(state, at);
    for (const quest of [...quests.daily, ...quests.weekly, ...quests.seasonal]) {
      const period = state[CADENCE_PERIOD[quest.cadence]];
      if (period.key !== periodKeys(at)[CADENCE_PERIOD[quest.cadence]]) continue;
      if (period.done.includes(quest.key) || questValue(period, quest.metric) < quest.goal) {
        continue;
      }
      period.done.push(quest.key);
      outcome.quests.push(quest);
      log(state, { at, kind: "quest", ref: quest.key, xp: quest.xp });
      grant(state, outcome, at, quest.xp);
      if (quest.cadence === "DAILY") {
        state.dailyDone += 1;
        if (state.dailyDone % CARD_DAILY_EVERY === 0) {
          dropCard(state, outcome, at, `diarias:${state.dailyDone}`);
        }
      } else if (quest.cadence === "SEASONAL") {
        dropCard(state, outcome, at, `mision:${period.key}:${quest.key}`);
      } else if (quests.weekly.every((weekly) => period.done.includes(weekly.key))) {
        log(state, { at, kind: "quest", ref: WEEK_COMPLETE, xp: 0 });
        dropCard(state, outcome, at, `semana:${period.key}`);
      }
      changed = true;
    }

    if (state.season.key === seasonOf(at).key) {
      const tier = passTier(state);
      for (const reward of SEASON_PASS_REWARDS) {
        if (reward.tier > tier) continue;
        const claimed = reward.premium ? state.pass.premium : state.pass.free;
        if (claimed.includes(reward.tier)) continue;
        if (reward.premium && state.level < PREMIUM_LEVEL) continue;
        claimed.push(reward.tier);
        outcome.rewards.push(reward);
        log(state, {
          at,
          kind: "pass",
          ref: `${reward.tier}:${reward.premium ? "premium" : "free"}`,
          xp: 0,
        });
        if (reward.kind === "xp") {
          grant(state, outcome, at, reward.tier * 5, { season: false });
        } else if (reward.kind === "carta") {
          dropCard(state, outcome, at, `pase:${state.pass.season}:${reward.tier}`);
        } else if (!state.unlocks.includes(reward.label)) {
          state.unlocks.push(reward.label);
        }
        changed = true;
      }
    }

    if (!changed) return;
  }
}

/* ── Aplicar un evento ────────────────────────────────────────────────────────────────── */

const STREAK_EVENTS: ReadonlySet<GameEventType> = new Set([
  "watch",
  "complete",
  "aura-flow",
  "party",
]);

/** Aplica un evento sobre `state` (lo modifica). Si lo rechaza, solo pudo avanzar el período. */
function step(state: GamificationState, event: GameEvent, now: number): Outcome {
  if (!isValidEvent(event, now)) return emptyOutcome(false, "invalid");
  const eventKey = `evento:${event.id}`;
  if (state.seen.includes(hashString(eventKey).toString(36))) {
    return emptyOutcome(false, "duplicate");
  }
  const { at } = event;
  roll(state, at);
  const countKey = `n_${event.type}`;
  const amount = event.type === "watch" ? event.minutes : 1;
  if (dayCount(state, at, countKey) + amount > DAILY_EVENT_CAP[event.type]) {
    return emptyOutcome(false, "capped");
  }
  once(state, eventKey);
  const outcome = emptyOutcome(true);
  bump(state, at, countKey, amount);
  const today = dayKey(at);

  switch (event.type) {
    case "watch": {
      const genres = event.genres ?? [];
      bump(state, at, event.live ? "live_minutes" : "minutes_watched", event.minutes);
      if (addGenres(state, at, genres) && once(state, `genero-nuevo:${event.slug}:${today}`)) {
        bump(state, at, "new_genre_sessions");
      }
      if (event.tv && once(state, `tv:${event.slug}:${today}`)) bump(state, at, "tv_sessions");
      if (event.resumed && once(state, `retomar:${event.slug}:${today}`)) {
        bump(state, at, "resumed_titles");
      }
      if (event.fromSearch && once(state, `busqueda:${event.slug}:${today}`)) {
        bump(state, at, "search_plays");
      }
      const hour = new Date(at).getHours();
      if (hour >= 2 && hour < 6 && once(state, `trasnoche:${today}`)) {
        bump(state, at, "late_night_sessions");
      }
      grantActivity(state, outcome, at, event.minutes * XP_RULES.minute, "minutes");
      break;
    }
    case "complete": {
      const genres = event.genres ?? [];
      addGenres(state, at, genres);
      bump(state, at, event.kind === "movie" ? "movies_watched" : "episodes_watched");
      if (genres.includes("documental")) bump(state, at, "documentaries_watched");
      if (event.seasonFinale) bump(state, at, "seasons_completed");
      grantActivity(state, outcome, at, event.kind === "movie" ? XP_RULES.movie : XP_RULES.episode);
      break;
    }
    case "trailer":
      if (!once(state, `trailer:${event.slug}:${today}`)) break;
      bump(state, at, "trailers_watched");
      grantActivity(state, outcome, at, XP_RULES.trailer);
      break;
    case "list":
      raise(state.metrics, "list_items", event.size);
      if (!once(state, `lista:${event.slug}`)) break;
      bump(state, at, "list_items_added");
      grantActivity(state, outcome, at, XP_RULES.list);
      break;
    case "rate":
      if (!once(state, `calificar:${event.slug}`)) break;
      bump(state, at, "ratings_given");
      grantActivity(state, outcome, at, XP_RULES.rate);
      break;
    case "aura-flow": {
      bump(state, at, "aura_flow_rounds", event.rounds);
      const room = Math.max(0, DAILY_XP_CAP - dayCount(state, at, "xp_aura_flow"));
      const xp = Math.min(room, event.xp);
      if (xp > 0) {
        bump(state, at, "xp_aura_flow", xp);
        grant(state, outcome, at, xp);
      }
      break;
    }
    case "party":
      bump(state, at, "parties_joined");
      if (event.host) bump(state, at, "parties_hosted");
      grantActivity(state, outcome, at, event.host ? XP_RULES.partyHost : XP_RULES.partyJoin);
      break;
    case "visit":
      if (event.tv && once(state, `tv-visita:${today}`)) bump(state, at, "tv_visits");
      break;
  }

  markDay(state, at);
  if (STREAK_EVENTS.has(event.type)) touchStreak(state, outcome, at);
  trackYear(state, event);
  settle(state, outcome, at);
  return outcome;
}

/**
 * Aplica un evento. `now` es la hora del que lo recibe (para rechazar fechas imposibles); por
 * defecto, la del evento.
 */
export function applyEvent(
  current: GamificationState,
  event: GameEvent,
  now: number = event.at,
): Applied {
  const state = clone(current);
  const outcome = step(state, event, now);
  return { state: outcome.accepted ? state : current, outcome };
}

/** Aplica varios eventos en orden (copia el estado una sola vez). */
export function applyEvents(
  current: GamificationState,
  events: readonly GameEvent[],
  now?: number,
): { state: GamificationState; outcomes: Outcome[] } {
  const state = clone(current);
  const outcomes = events.map((event) => step(state, event, now ?? event.at));
  return { state, outcomes };
}

/**
 * Suma XP que no viene de un evento (el XP de Aura Flow anterior al motor) y reacomoda nivel,
 * logros y pase.
 */
export function grantXp(current: GamificationState, xp: number, at: number): Applied {
  const state = clone(current);
  roll(state, at);
  const outcome = emptyOutcome(true);
  grant(state, outcome, at, Math.max(0, Math.floor(xp)), { season: false });
  settle(state, outcome, at);
  return { state, outcome };
}

/* ── Lectura segura (localStorage y servidor) ─────────────────────────────────────────── */

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function numbers(value: unknown, keys?: number): Record<string, number> {
  if (!isObject(value)) return {};
  const entries = Object.entries(value).filter(
    (entry): entry is [string, number] =>
      typeof entry[1] === "number" && Number.isFinite(entry[1]) && entry[1] >= 0,
  );
  return Object.fromEntries(keys ? entries.slice(0, keys) : entries);
}

function strings(value: unknown, max: number): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string").slice(-max)
    : [];
}

function period(value: unknown, fallback: string): Period {
  if (!isObject(value) || typeof value.key !== "string") return emptyPeriod(fallback);
  return {
    key: value.key,
    metrics: numbers(value.metrics, 80),
    genres: strings(value.genres, GENRES_MAX),
    days: strings(value.days, 100),
    done: strings(value.done, 40),
  };
}

function yearStats(value: unknown): YearStats | null {
  if (!isObject(value) || typeof value.year !== "number") return null;
  const base = emptyYear(value.year);
  const titles = isObject(value.titles)
    ? Object.fromEntries(
        Object.entries(value.titles)
          .filter(
            (entry): entry is [string, { name: string; minutes: number }] =>
              isObject(entry[1]) &&
              typeof entry[1].name === "string" &&
              typeof entry[1].minutes === "number",
          )
          .slice(0, YEAR_TITLES_MAX),
      )
    : {};
  const list = (input: unknown, length: number) =>
    Array.from({ length }, (_, i) => {
      const item = Array.isArray(input) ? input[i] : 0;
      return typeof item === "number" && item >= 0 ? item : 0;
    });
  const count = (key: keyof YearStats) =>
    typeof value[key] === "number" ? Math.max(0, value[key]) : 0;
  return {
    ...base,
    minutes: count("minutes"),
    liveMinutes: count("liveMinutes"),
    episodes: count("episodes"),
    movies: count("movies"),
    days: count("days"),
    rounds: count("rounds"),
    parties: count("parties"),
    ratings: count("ratings"),
    titles,
    genres: numbers(value.genres, 40),
    hours: list(value.hours, 24),
    months: list(value.months, 12),
    lastDay: typeof value.lastDay === "string" ? value.lastDay : null,
  };
}

/**
 * Estado guardado → estado válido (o `null` si no se reconoce). El nivel se recalcula siempre
 * desde el XP. Con `maxXp`, el XP se recorta a lo plausible.
 */
export function parseState(
  raw: unknown,
  now: number,
  { maxXp }: { maxXp?: number } = {},
): GamificationState | null {
  if (!isObject(raw) || raw.v !== 1 || typeof raw.seed !== "string") return null;
  const base = createState(raw.seed, now);
  const xpRaw = typeof raw.xp === "number" && Number.isFinite(raw.xp) ? Math.floor(raw.xp) : 0;
  const xp = Math.max(0, maxXp === undefined ? xpRaw : Math.min(xpRaw, maxXp));
  const streak = isObject(raw.streak) ? raw.streak : {};
  const pass = isObject(raw.pass) ? raw.pass : {};
  const cards = Array.isArray(raw.cards)
    ? [...new Set(raw.cards.filter((n): n is number => isInt(n, 1, ALBUM_SIZE)))]
    : [];
  const log = Array.isArray(raw.log)
    ? raw.log
        .filter(
          (entry): entry is LogEntry =>
            isObject(entry) &&
            typeof entry.at === "number" &&
            typeof entry.ref === "string" &&
            typeof entry.kind === "string",
        )
        .slice(0, LOG_MAX)
    : [];
  const count = (value: unknown, max = Number.MAX_SAFE_INTEGER) =>
    typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0;
  return {
    ...base,
    createdAt: typeof raw.createdAt === "number" ? raw.createdAt : now,
    xp,
    level: levelInfo(xp).level,
    metrics: numbers(raw.metrics, 80),
    genres: strings(raw.genres, GENRES_MAX),
    day: period(raw.day, base.day.key),
    week: period(raw.week, base.week.key),
    season: period(raw.season, base.season.key),
    streak: {
      current: count(streak.current),
      best: Math.max(count(streak.best), count(streak.current)),
      last: typeof streak.last === "string" ? streak.last : null,
      freezes: count(streak.freezes, MAX_FREEZES),
    },
    achievements: numbers(raw.achievements, ACHIEVEMENTS.length),
    cards,
    pass: {
      season: typeof pass.season === "string" ? pass.season : base.pass.season,
      free: (Array.isArray(pass.free) ? pass.free : []).filter((n) => isInt(n, 1, PASS_TIERS)),
      premium: (Array.isArray(pass.premium) ? pass.premium : []).filter((n) =>
        isInt(n, 1, PASS_TIERS),
      ),
    },
    unlocks: strings(raw.unlocks, 60),
    dailyDone: count(raw.dailyDone),
    lastVisit: typeof raw.lastVisit === "string" ? raw.lastVisit : null,
    seen: strings(raw.seen, SEEN_MAX),
    log,
    year: yearStats(raw.year),
    lastYear: yearStats(raw.lastYear),
  };
}

/** XP máximo plausible para un perfil creado en `createdAt` (el servidor recorta con esto). */
export function plausibleXp(createdAt: number, now: number): number {
  const days = Math.max(0, Math.ceil((now - createdAt) / 86_400_000));
  return (days + 1) * MAX_XP_PER_DAY;
}

/**
 * Sincronización: de dos copias del estado, la que tiene más progreso (más XP y, a igual XP,
 * más eventos contados). Una copia ilegible pierde.
 */
export function pickRicher(mine: unknown, theirs: unknown, now: number): "mine" | "theirs" {
  const a = parseState(mine, now);
  const b = parseState(theirs, now);
  if (!a) return "theirs";
  if (!b) return "mine";
  if (a.xp !== b.xp) return a.xp > b.xp ? "mine" : "theirs";
  return a.seen.length > b.seen.length ? "mine" : "theirs";
}
