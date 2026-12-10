import { dateFormat } from "@/lib/i18n/format";
import { DEFAULT_LOCALE, LOCALE_TAGS, type Locale } from "@/lib/i18n/locales";

import { demoState, type DemoTitle } from "./demo";
import type { GamificationState, YearStats } from "./engine";
import { levelInfo, type LevelTier } from "./levels";

/** Con menos que esto en el año, el Wrapped muestra un ejemplo (avisado) en vez de datos vacíos. */
export const WRAPPED_MIN_MINUTES = 60;

export interface WrappedTitle {
  slug: string;
  name: string;
  minutes: number;
}

export interface WrappedGenre {
  id: string;
  name: string;
  minutes: number;
  /** 0 a 1, sobre los minutos con género. */
  share: number;
}

export interface WrappedPersona {
  name: string;
  detail: string;
}

export interface WrappedData {
  year: number;
  /** `true`: no hay datos suficientes y es un ejemplo. */
  sample: boolean;
  minutes: number;
  liveMinutes: number;
  hours: number;
  days: number;
  episodes: number;
  movies: number;
  rounds: number;
  parties: number;
  ratings: number;
  titles: WrappedTitle[];
  genres: WrappedGenre[];
  /** Minutos por hora (24) y la hora pico. */
  byHour: number[];
  peakHour: number;
  persona: WrappedPersona;
  /** Minutos por mes (12) y el mejor mes (0–11). */
  byMonth: number[];
  bestMonth: number;
  level: number;
  tier: LevelTier;
  achievements: number;
  cards: number;
  bestStreak: number;
}

/** Nombre del mes (0–11) en minúscula: "enero", "january" → se capitaliza al mostrarlo. */
export const monthName = (month: number, locale: Locale = DEFAULT_LOCALE): string =>
  dateFormat(locale, { month: "long", timeZone: "UTC" })
    .format(Date.UTC(2026, month, 15))
    .toLocaleLowerCase(LOCALE_TAGS[locale]);

const PERSONAS: Readonly<Record<Locale, readonly WrappedPersona[]>> = {
  es: [
    { name: "Búho de medianoche", detail: "Lo tuyo arranca cuando la casa duerme." },
    { name: "Madrugador", detail: "Un episodio con el primer mate del día." },
    { name: "Maratonista de mediodía", detail: "El almuerzo viene con capítulo." },
    { name: "Fan de la siesta", detail: "Las tardes son tu horario central." },
    { name: "Prime time", detail: "La cena y una buena historia: un clásico." },
    { name: "Trasnochador", detail: "Siempre hay tiempo para uno más antes de dormir." },
  ],
  en: [
    { name: "Midnight owl", detail: "Your day starts when the house falls asleep." },
    { name: "Early bird", detail: "An episode with your first coffee of the day." },
    { name: "Lunchtime binger", detail: "Lunch comes with an episode." },
    { name: "Afternoon fan", detail: "Afternoons are your prime time." },
    { name: "Prime time", detail: "Dinner and a good story: a classic." },
    { name: "Night owl", detail: "There's always time for one more before bed." },
  ],
};

/** Qué tipo de espectador sos según la hora en la que más mirás. */
export function personaFor(hour: number, locale: Locale = DEFAULT_LOCALE): WrappedPersona {
  const slot = hour < 5 ? 0 : hour < 10 ? 1 : hour < 14 ? 2 : hour < 19 ? 3 : hour < 22 ? 4 : 5;
  const personas = PERSONAS[locale];
  return personas[slot] ?? personas[0] ?? { name: "", detail: "" };
}

/** Comparación para dimensionar los minutos ("como N películas"). */
export function minutesComparison(minutes: number, locale: Locale = DEFAULT_LOCALE): string {
  const movies = Math.round(minutes / 110);
  const en = locale === "en";
  if (movies >= 2) {
    return en
      ? `That's like ${movies} movies back to back.`
      : `Es como ver ${movies} películas seguidas.`;
  }
  const episodes = Math.max(1, Math.round(minutes / 45));
  if (episodes === 1) return en ? "That's like one long episode." : "Es como un episodio largo.";
  return en ? `That's like ${episodes} episodes.` : `Es como ${episodes} episodios.`;
}

const indexOfMax = (values: readonly number[]) =>
  values.reduce((best, value, index) => (value > (values[best] ?? 0) ? index : best), 0);

/** El año para mostrar: el actual si tiene datos, si no el anterior (enero), si no nada. */
export function pickYear(state: GamificationState): YearStats | null {
  if (state.year && state.year.minutes >= WRAPPED_MIN_MINUTES) return state.year;
  if (state.lastYear && state.lastYear.minutes >= WRAPPED_MIN_MINUTES) return state.lastYear;
  return null;
}

/** Arma el Wrapped de un estado (o un ejemplo si el año no tiene datos suficientes). */
export function wrappedFrom(
  state: GamificationState,
  options: {
    now: number;
    genreNames?: Readonly<Record<string, string>>;
    /** Títulos para el ejemplo cuando no hay datos. */
    sampleTitles?: readonly DemoTitle[];
    locale?: Locale;
  },
): WrappedData | null {
  let source = state;
  let stats = pickYear(state);
  let sample = false;
  if (!stats) {
    if (!options.sampleTitles?.length) return null;
    source = demoState("ejemplo", options.now, options.sampleTitles);
    stats = source.year;
    sample = true;
    if (!stats) return null;
  }
  const names = options.genreNames ?? {};
  const titles = Object.entries(stats.titles)
    .map(([slug, title]) => ({ slug, name: title.name, minutes: title.minutes }))
    .sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name))
    .slice(0, 5);
  const genreTotal = Object.values(stats.genres).reduce((sum, value) => sum + value, 0);
  const genres = Object.entries(stats.genres)
    .map(([id, minutes]) => ({
      id,
      name: names[id] ?? id,
      minutes,
      share: genreTotal > 0 ? minutes / genreTotal : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name))
    .slice(0, 5);
  const peakHour = indexOfMax(stats.hours);
  const info = levelInfo(source.xp);
  return {
    year: stats.year,
    sample,
    minutes: stats.minutes,
    liveMinutes: stats.liveMinutes,
    hours: Math.round((stats.minutes + stats.liveMinutes) / 60),
    days: stats.days,
    episodes: stats.episodes,
    movies: stats.movies,
    rounds: stats.rounds,
    parties: stats.parties,
    ratings: stats.ratings,
    titles,
    genres,
    byHour: [...stats.hours],
    peakHour,
    persona: personaFor(peakHour, options.locale),
    byMonth: [...stats.months],
    bestMonth: indexOfMax(stats.months),
    level: info.level,
    tier: info.tier,
    achievements: Object.keys(source.achievements).length,
    cards: source.cards.length,
    bestStreak: source.streak.best,
  };
}

/** "21 a 22 h" / "21:00–22:00". */
export const hourLabel = (hour: number, locale: Locale = DEFAULT_LOCALE): string =>
  locale === "en" ? `${hour}:00–${(hour + 1) % 24}:00` : `${hour} a ${(hour + 1) % 24} h`;
