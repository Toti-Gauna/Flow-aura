/**
 * Definiciones de logros, misiones y pase de temporada. Son datos: el motor que los
 * evalúa (eventos → métricas → desbloqueos) llega en la fase 10. El seed los carga en
 * la base (en español) y la UI muestra los textos en el idioma de la pantalla con
 * `achievementText`, `questText` y `rewardLabel`.
 */

import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

type Localized<T> = Readonly<Record<Locale, T>>;
type Five = readonly [string, string, string, string, string];

export type Rarity = "COMMON" | "RARE" | "EPIC" | "LEGENDARY";
export type QuestCadence = "DAILY" | "WEEKLY" | "SEASONAL";

export interface AchievementDef {
  key: string;
  name: string;
  description: string;
  category: string;
  /** Nombre de ícono Lucide. */
  icon: string;
  xp: number;
  rarity: Rarity;
  secret: boolean;
  metric: string;
  threshold: number;
}

interface Family {
  key: string;
  category: Localized<string>;
  icon: string;
  metric: string;
  thresholds: readonly [number, number, number, number, number];
  names: Localized<Five>;
  describe: Localized<(n: number) => string>;
  /** Desde qué nivel (1–5) el logro es secreto. */
  secretFrom?: number;
}

const FAMILIES: readonly Family[] = [
  {
    key: "maraton",
    category: { es: "Series", en: "Series" },
    icon: "Tv",
    metric: "episodes_watched",
    thresholds: [1, 10, 50, 150, 500],
    names: {
      es: ["Primer capítulo", "Enganche", "Maratonista", "Sin pausa", "Leyenda del sillón"],
      en: ["First episode", "Hooked", "Binge watcher", "Nonstop", "Couch legend"],
    },
    describe: {
      es: (n) => (n === 1 ? "Mirá tu primer episodio." : `Mirá ${n} episodios.`),
      en: (n) => (n === 1 ? "Watch your first episode." : `Watch ${n} episodes.`),
    },
  },
  {
    key: "cine",
    category: { es: "Películas", en: "Movies" },
    icon: "Clapperboard",
    metric: "movies_watched",
    thresholds: [1, 10, 30, 75, 200],
    names: {
      es: ["Primera función", "Cinéfilo", "Butaca preferida", "Crítico de culto", "Archivo vivo"],
      en: ["Opening night", "Cinephile", "Favorite seat", "Cult critic", "Living archive"],
    },
    describe: {
      es: (n) => (n === 1 ? "Terminá tu primera película." : `Terminá ${n} películas.`),
      en: (n) => (n === 1 ? "Finish your first movie." : `Finish ${n} movies.`),
    },
  },
  {
    key: "racha",
    category: { es: "Rachas", en: "Streaks" },
    icon: "Flame",
    metric: "streak_days",
    thresholds: [3, 7, 30, 100, 365],
    names: {
      es: ["Tres al hilo", "Semana completa", "Mes de aura", "Cien días", "Un año brillando"],
      en: ["Three in a row", "Full week", "Month of aura", "A hundred days", "A year of glow"],
    },
    describe: {
      es: (n) => `Mantené una racha de ${n} días.`,
      en: (n) => `Keep a ${n}-day streak.`,
    },
  },
  {
    key: "generos",
    category: { es: "Exploración", en: "Exploration" },
    icon: "Compass",
    metric: "genres_explored",
    thresholds: [3, 6, 9, 12, 15],
    names: {
      es: ["Curioso", "Explorador", "Ecléctico", "Sin fronteras", "Enciclopedia"],
      en: ["Curious", "Explorer", "Eclectic", "No borders", "Encyclopedia"],
    },
    describe: {
      es: (n) => `Mirá títulos de ${n} géneros distintos.`,
      en: (n) => `Watch titles from ${n} different genres.`,
    },
  },
  {
    key: "vivo",
    category: { es: "TV en vivo", en: "Live TV" },
    icon: "Radio",
    metric: "live_minutes",
    thresholds: [30, 300, 1200, 3000, 10000],
    names: {
      es: ["Al aire", "Zapping", "Fiel a la grilla", "Noche de canales", "Antena dorada"],
      en: ["On air", "Channel surfer", "Loyal to the guide", "Channel night", "Golden antenna"],
    },
    describe: {
      es: (n) => `Mirá ${n} minutos de TV en vivo.`,
      en: (n) => `Watch ${n} minutes of live TV.`,
    },
  },
  {
    key: "party",
    category: { es: "Social", en: "Social" },
    icon: "Users",
    metric: "parties_joined",
    thresholds: [1, 5, 15, 40, 100],
    names: {
      es: ["Primera juntada", "Anfitrión", "Sala llena", "Alma de la fiesta", "Leyenda de la sala"],
      en: ["First hangout", "Host", "Full house", "Life of the party", "Room legend"],
    },
    describe: {
      es: (n) =>
        n === 1 ? "Sumate a tu primera Watch Party." : `Participá en ${n} Watch Parties.`,
      en: (n) => (n === 1 ? "Join your first Watch Party." : `Join ${n} Watch Parties.`),
    },
  },
  {
    key: "lista",
    category: { es: "Mi Lista", en: "My List" },
    icon: "Bookmark",
    metric: "list_items",
    thresholds: [1, 10, 25, 50, 100],
    names: {
      es: ["Guardado", "Coleccionista", "Curador", "Biblioteca", "Archivo personal"],
      en: ["Saved", "Collector", "Curator", "Library", "Personal archive"],
    },
    describe: {
      es: (n) => (n === 1 ? "Agregá un título a Mi Lista." : `Tené ${n} títulos en Mi Lista.`),
      en: (n) => (n === 1 ? "Add a title to My List." : `Have ${n} titles in My List.`),
    },
  },
  {
    key: "opinion",
    category: { es: "Comunidad", en: "Community" },
    icon: "ThumbsUp",
    metric: "ratings_given",
    thresholds: [1, 10, 50, 150, 400],
    names: {
      es: ["Primera opinión", "Opinólogo", "Voz del público", "Jurado", "Crítico mayor"],
      en: ["First opinion", "Opinionated", "Voice of the crowd", "Jury", "Head critic"],
    },
    describe: {
      es: (n) => (n === 1 ? "Calificá un título." : `Calificá ${n} títulos.`),
      en: (n) => (n === 1 ? "Rate a title." : `Rate ${n} titles.`),
    },
  },
  {
    key: "cartas",
    category: { es: "Colección", en: "Collection" },
    icon: "Layers",
    metric: "cards_collected",
    thresholds: [1, 10, 30, 60, 120],
    names: {
      es: ["Primera carta", "Mazo", "Coleccionista de cartas", "Álbum completo", "Holográfico"],
      en: ["First card", "Deck", "Card collector", "Full album", "Holographic"],
    },
    describe: {
      es: (n) => (n === 1 ? "Conseguí tu primera carta." : `Juntá ${n} cartas coleccionables.`),
      en: (n) => (n === 1 ? "Get your first card." : `Collect ${n} collectible cards.`),
    },
  },
  {
    key: "aura-flow",
    category: { es: "Juegos", en: "Games" },
    icon: "Brush",
    metric: "aura_flow_rounds",
    thresholds: [1, 10, 50, 150, 500],
    names: {
      es: ["Primer trazo", "Equipo creativo", "Mano rápida", "Artista de sala", "Maestro del aura"],
      en: ["First stroke", "Creative team", "Quick hand", "Room artist", "Aura master"],
    },
    describe: {
      es: (n) =>
        n === 1 ? "Jugá tu primera ronda de Aura Flow." : `Jugá ${n} rondas de Aura Flow.`,
      en: (n) =>
        n === 1 ? "Play your first round of Aura Flow." : `Play ${n} rounds of Aura Flow.`,
    },
  },
  {
    key: "trasnoche",
    category: { es: "Secretos", en: "Secrets" },
    icon: "Moon",
    metric: "late_night_sessions",
    thresholds: [1, 5, 15, 40, 100],
    names: {
      es: ["Trasnoche", "Búho", "Luz de luna", "Guardia nocturna", "Insomne"],
      en: ["Late night", "Night owl", "Moonlight", "Night watch", "Insomniac"],
    },
    describe: {
      es: (n) => `Mirá algo después de las 2 de la mañana ${n === 1 ? "una vez" : `${n} veces`}.`,
      en: (n) => `Watch something after 2 a.m. ${n === 1 ? "once" : `${n} times`}.`,
    },
    secretFrom: 1,
  },
  {
    key: "nivel",
    category: { es: "Aura Levels", en: "Aura Levels" },
    icon: "Sparkles",
    metric: "level_reached",
    thresholds: [5, 10, 20, 35, 50],
    names: {
      es: ["Chispa", "Resplandor", "Flujo", "Prisma", "Supernova"],
      en: ["Spark", "Glow", "Flow", "Prism", "Supernova"],
    },
    describe: {
      es: (n) => `Llegá al nivel ${n}.`,
      en: (n) => `Reach level ${n}.`,
    },
  },
];

const TIER_XP = [50, 100, 250, 500, 1000] as const;
const TIER_RARITY: readonly Rarity[] = ["COMMON", "COMMON", "RARE", "EPIC", "LEGENDARY"];

export const ACHIEVEMENTS: readonly AchievementDef[] = FAMILIES.flatMap((family) =>
  family.thresholds.map((threshold, i) => ({
    key: `${family.key}-${i + 1}`,
    name: family.names[DEFAULT_LOCALE][i] ?? family.key,
    description: family.describe[DEFAULT_LOCALE](threshold),
    category: family.category[DEFAULT_LOCALE],
    icon: family.icon,
    xp: TIER_XP[i] ?? 50,
    rarity: TIER_RARITY[i] ?? "COMMON",
    secret: family.secretFrom !== undefined && i + 1 >= family.secretFrom,
    metric: family.metric,
    threshold,
  })),
);

const FAMILY_BY_KEY = new Map(FAMILIES.map((family) => [family.key, family]));

/** Nombre, descripción y categoría de un logro en un idioma. */
export function achievementText(
  achievement: AchievementDef,
  locale: Locale,
): { name: string; description: string; category: string } {
  const match = /^(.+)-(\d+)$/.exec(achievement.key);
  const family = match ? FAMILY_BY_KEY.get(match[1] ?? "") : undefined;
  const name = family?.names[locale][Number(match?.[2]) - 1];
  if (!family || !name) return achievement;
  return {
    name,
    description: family.describe[locale](achievement.threshold),
    category: family.category[locale],
  };
}

export interface QuestDef {
  key: string;
  name: string;
  description: string;
  cadence: QuestCadence;
  metric: string;
  goal: number;
  xp: number;
}

type QuestRow = readonly [
  key: string,
  name: string,
  description: string,
  metric: string,
  goal: number,
  xp: number,
];

const DAILY: readonly QuestRow[] = [
  ["d-episodio", "Un capítulo más", "Mirá un episodio completo.", "episodes_watched", 1, 20],
  [
    "d-minutos",
    "Media hora de aura",
    "Mirá 30 minutos de cualquier título.",
    "minutes_watched",
    30,
    20,
  ],
  ["d-vivo", "Prendé la tele", "Mirá 15 minutos de TV en vivo.", "live_minutes", 15, 15],
  ["d-calificar", "Tu opinión cuenta", "Calificá un título.", "ratings_given", 1, 10],
  ["d-lista", "Para después", "Agregá un título a Mi Lista.", "list_items_added", 1, 10],
  ["d-trailer", "Primer vistazo", "Mirá 2 tráilers.", "trailers_watched", 2, 10],
  [
    "d-genero",
    "Salí de la zona de confort",
    "Mirá algo de un género que no viste esta semana.",
    "new_genre_sessions",
    1,
    25,
  ],
  [
    "d-buscar",
    "Detective",
    "Encontrá un título con la búsqueda y empezalo.",
    "search_plays",
    1,
    15,
  ],
  ["d-aura-flow", "Ronda rápida", "Jugá una ronda de Aura Flow.", "aura_flow_rounds", 1, 20],
  ["d-continuar", "Retomá", 'Seguí un título desde "Seguir viendo".', "resumed_titles", 1, 15],
];

const WEEKLY: readonly QuestRow[] = [
  ["w-episodios", "Semana de series", "Mirá 7 episodios.", "episodes_watched", 7, 100],
  ["w-peliculas", "Cine en casa", "Terminá 2 películas.", "movies_watched", 2, 100],
  ["w-horas", "Cinco horas de aura", "Mirá 300 minutos en total.", "minutes_watched", 300, 120],
  ["w-vivo", "Fiel a la grilla", "Mirá 2 horas de TV en vivo.", "live_minutes", 120, 80],
  ["w-generos", "Paladar amplio", "Mirá títulos de 4 géneros.", "genres_explored", 4, 90],
  ["w-party", "Juntada", "Participá en una Watch Party.", "parties_joined", 1, 120],
  ["w-calificar", "Jurado de la semana", "Calificá 5 títulos.", "ratings_given", 5, 60],
  ["w-racha", "Constancia", "Entrá 5 días distintos.", "active_days", 5, 100],
  ["w-documental", "Historias reales", "Mirá un documental.", "documentaries_watched", 1, 70],
  [
    "w-temporada",
    "Final de temporada",
    "Terminá una temporada completa.",
    "seasons_completed",
    1,
    150,
  ],
  ["w-aura-flow", "Equipo de la semana", "Jugá 5 rondas de Aura Flow.", "aura_flow_rounds", 5, 90],
  ["w-tv", "Desde el sillón", "Mirá un título en la app de TV.", "tv_sessions", 1, 60],
];

const SEASONAL: readonly QuestRow[] = [
  [
    "s-episodios",
    "Temporada intensa",
    "Mirá 60 episodios esta temporada.",
    "episodes_watched",
    60,
    600,
  ],
  [
    "s-peliculas",
    "Festival propio",
    "Terminá 15 películas esta temporada.",
    "movies_watched",
    15,
    600,
  ],
  ["s-generos", "Todo el mapa", "Mirá títulos de los 15 géneros.", "genres_explored", 15, 800],
  ["s-racha", "Llama encendida", "Llegá a una racha de 21 días.", "streak_days", 21, 700],
  ["s-cartas", "Álbum de temporada", "Juntá 20 cartas coleccionables.", "cards_collected", 20, 500],
  ["s-party", "Anfitrión del año", "Organizá 5 Watch Parties.", "parties_hosted", 5, 600],
  ["s-vivo", "Antena de oro", "Mirá 20 horas de TV en vivo.", "live_minutes", 1200, 500],
  ["s-logros", "Vitrina", "Desbloqueá 10 logros esta temporada.", "achievements_unlocked", 10, 700],
];

const toQuests = (rows: readonly QuestRow[], cadence: QuestCadence): QuestDef[] =>
  rows.map(([key, name, description, metric, goal, xp]) => ({
    key,
    name,
    description,
    cadence,
    metric,
    goal,
    xp,
  }));

export const QUESTS: readonly QuestDef[] = [
  ...toQuests(DAILY, "DAILY"),
  ...toQuests(WEEKLY, "WEEKLY"),
  ...toQuests(SEASONAL, "SEASONAL"),
];

/** Nombre y descripción en inglés de cada misión (el español vive en las filas de arriba). */
export const QUEST_TEXT_EN: Readonly<Record<string, readonly [name: string, description: string]>> =
  {
    "d-episodio": ["One more episode", "Watch a full episode."],
    "d-minutos": ["Half an hour of aura", "Watch 30 minutes of any title."],
    "d-vivo": ["Turn on the TV", "Watch 15 minutes of live TV."],
    "d-calificar": ["Your opinion counts", "Rate a title."],
    "d-lista": ["For later", "Add a title to My List."],
    "d-trailer": ["First look", "Watch 2 trailers."],
    "d-genero": ["Leave your comfort zone", "Watch something from a genre you skipped this week."],
    "d-buscar": ["Detective", "Find a title with search and start it."],
    "d-aura-flow": ["Quick round", "Play a round of Aura Flow."],
    "d-continuar": ["Pick it up", 'Continue a title from "Continue watching".'],
    "w-episodios": ["Series week", "Watch 7 episodes."],
    "w-peliculas": ["Home cinema", "Finish 2 movies."],
    "w-horas": ["Five hours of aura", "Watch 300 minutes in total."],
    "w-vivo": ["Loyal to the guide", "Watch 2 hours of live TV."],
    "w-generos": ["Broad taste", "Watch titles from 4 genres."],
    "w-party": ["Hangout", "Join a Watch Party."],
    "w-calificar": ["Jury of the week", "Rate 5 titles."],
    "w-racha": ["Consistency", "Visit on 5 different days."],
    "w-documental": ["True stories", "Watch a documentary."],
    "w-temporada": ["Season finale", "Finish a whole season."],
    "w-aura-flow": ["Team of the week", "Play 5 rounds of Aura Flow."],
    "w-tv": ["From the couch", "Watch a title on the TV app."],
    "s-episodios": ["Intense season", "Watch 60 episodes this season."],
    "s-peliculas": ["Your own festival", "Finish 15 movies this season."],
    "s-generos": ["The whole map", "Watch titles from all 15 genres."],
    "s-racha": ["Burning flame", "Reach a 21-day streak."],
    "s-cartas": ["Season album", "Collect 20 collectible cards."],
    "s-party": ["Host of the year", "Host 5 Watch Parties."],
    "s-vivo": ["Golden antenna", "Watch 20 hours of live TV."],
    "s-logros": ["Trophy case", "Unlock 10 achievements this season."],
  };

/** Nombre y descripción de una misión en un idioma. */
export function questText(quest: QuestDef, locale: Locale): { name: string; description: string } {
  const english = locale === "en" ? QUEST_TEXT_EN[quest.key] : undefined;
  return english ? { name: english[0], description: english[1] } : quest;
}

export interface SeasonPassRewardDef {
  tier: number;
  premium: boolean;
  kind: "avatar" | "marco" | "tinta" | "fondo" | "carta" | "xp";
  label: string;
}

export const SEASON_PASS = {
  slug: "temporada-aurora",
  name: "Temporada Aurora",
  tiers: 50,
  /** Duración en días desde el inicio. */
  days: 90,
} as const;

const PREMIUM_KINDS = ["avatar", "marco", "tinta", "fondo", "carta"] as const;

const REWARD_KIND: Localized<Record<(typeof PREMIUM_KINDS)[number], string>> = {
  es: { avatar: "Avatar", marco: "Marco", tinta: "Tinta", fondo: "Fondo", carta: "Carta" },
  en: { avatar: "Avatar", marco: "Frame", tinta: "Ink", fondo: "Background", carta: "Card" },
};

/** Recompensas cosméticas: gratis cada 5 niveles, premium en todos. */
export const SEASON_PASS_REWARDS: readonly SeasonPassRewardDef[] = Array.from(
  { length: SEASON_PASS.tiers },
  (_, i) => i + 1,
).flatMap((tier) => {
  const kind = PREMIUM_KINDS[(tier - 1) % PREMIUM_KINDS.length] ?? "avatar";
  const premium: SeasonPassRewardDef = {
    tier,
    premium: true,
    kind,
    label: `${REWARD_KIND[DEFAULT_LOCALE][kind]} Aurora ${tier}`,
  };
  if (tier % 5 !== 0) return [premium];
  return [{ tier, premium: false, kind: "xp", label: `+${tier * 5} XP` }, premium];
});

/** Texto de una recompensa del pase en un idioma (`label` queda en español: es su id). */
export function rewardLabel(reward: SeasonPassRewardDef, locale: Locale): string {
  if (reward.kind === "xp") return reward.label;
  return `${REWARD_KIND[locale][reward.kind]} Aurora ${reward.tier}`;
}
