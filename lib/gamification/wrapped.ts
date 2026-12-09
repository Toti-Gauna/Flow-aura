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

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

export const monthName = (month: number): string => MONTHS[month] ?? "";

/** Qué tipo de espectador sos según la hora en la que más mirás. */
export function personaFor(hour: number): WrappedPersona {
  if (hour >= 0 && hour < 5) {
    return { name: "Búho de medianoche", detail: "Lo tuyo arranca cuando la casa duerme." };
  }
  if (hour < 10) {
    return { name: "Madrugador", detail: "Un episodio con el primer mate del día." };
  }
  if (hour < 14) {
    return { name: "Maratonista de mediodía", detail: "El almuerzo viene con capítulo." };
  }
  if (hour < 19) {
    return { name: "Fan de la siesta", detail: "Las tardes son tu horario central." };
  }
  if (hour < 22) {
    return { name: "Prime time", detail: "La cena y una buena historia: un clásico." };
  }
  return { name: "Trasnochador", detail: "Siempre hay tiempo para uno más antes de dormir." };
}

/** Comparación para dimensionar los minutos ("como N películas"). */
export function minutesComparison(minutes: number): string {
  const movies = Math.round(minutes / 110);
  if (movies >= 2) return `Es como ver ${movies} películas seguidas.`;
  const episodes = Math.max(1, Math.round(minutes / 45));
  return episodes === 1 ? "Es como un episodio largo." : `Es como ${episodes} episodios.`;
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
    persona: personaFor(peakHour),
    byMonth: [...stats.months],
    bestMonth: indexOfMax(stats.months),
    level: info.level,
    tier: info.tier,
    achievements: Object.keys(source.achievements).length,
    cards: source.cards.length,
    bestStreak: source.streak.best,
  };
}

/** "21 h" o "21 a 22 h". */
export const hourLabel = (hour: number): string => `${hour} a ${(hour + 1) % 24} h`;
