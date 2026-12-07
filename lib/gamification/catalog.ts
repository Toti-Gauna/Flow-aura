/**
 * Definiciones de logros, misiones y pase de temporada. Son datos: el motor que los
 * evalúa (eventos → métricas → desbloqueos) llega en la fase 10. El seed los carga en
 * la base y la UI los lee para mostrar el progreso.
 */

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
  category: string;
  icon: string;
  metric: string;
  thresholds: readonly [number, number, number, number, number];
  names: readonly [string, string, string, string, string];
  describe: (n: number) => string;
  /** Desde qué nivel (1–5) el logro es secreto. */
  secretFrom?: number;
}

const FAMILIES: readonly Family[] = [
  {
    key: "maraton",
    category: "Series",
    icon: "Tv",
    metric: "episodes_watched",
    thresholds: [1, 10, 50, 150, 500],
    names: ["Primer capítulo", "Enganche", "Maratonista", "Sin pausa", "Leyenda del sillón"],
    describe: (n) => (n === 1 ? "Mirá tu primer episodio." : `Mirá ${n} episodios.`),
  },
  {
    key: "cine",
    category: "Películas",
    icon: "Clapperboard",
    metric: "movies_watched",
    thresholds: [1, 10, 30, 75, 200],
    names: ["Primera función", "Cinéfilo", "Butaca preferida", "Crítico de culto", "Archivo vivo"],
    describe: (n) => (n === 1 ? "Terminá tu primera película." : `Terminá ${n} películas.`),
  },
  {
    key: "racha",
    category: "Rachas",
    icon: "Flame",
    metric: "streak_days",
    thresholds: [3, 7, 30, 100, 365],
    names: ["Tres al hilo", "Semana completa", "Mes de aura", "Cien días", "Un año brillando"],
    describe: (n) => `Mantené una racha de ${n} días.`,
  },
  {
    key: "generos",
    category: "Exploración",
    icon: "Compass",
    metric: "genres_explored",
    thresholds: [3, 6, 9, 12, 15],
    names: ["Curioso", "Explorador", "Ecléctico", "Sin fronteras", "Enciclopedia"],
    describe: (n) => `Mirá títulos de ${n} géneros distintos.`,
  },
  {
    key: "vivo",
    category: "TV en vivo",
    icon: "Radio",
    metric: "live_minutes",
    thresholds: [30, 300, 1200, 3000, 10000],
    names: ["Al aire", "Zapping", "Fiel a la grilla", "Noche de canales", "Antena dorada"],
    describe: (n) => `Mirá ${n} minutos de TV en vivo.`,
  },
  {
    key: "party",
    category: "Social",
    icon: "Users",
    metric: "parties_joined",
    thresholds: [1, 5, 15, 40, 100],
    names: [
      "Primera juntada",
      "Anfitrión",
      "Sala llena",
      "Alma de la fiesta",
      "Leyenda de la sala",
    ],
    describe: (n) =>
      n === 1 ? "Sumate a tu primera Watch Party." : `Participá en ${n} Watch Parties.`,
  },
  {
    key: "lista",
    category: "Mi Lista",
    icon: "Bookmark",
    metric: "list_items",
    thresholds: [1, 10, 25, 50, 100],
    names: ["Guardado", "Coleccionista", "Curador", "Biblioteca", "Archivo personal"],
    describe: (n) => (n === 1 ? "Agregá un título a Mi Lista." : `Tené ${n} títulos en Mi Lista.`),
  },
  {
    key: "opinion",
    category: "Comunidad",
    icon: "ThumbsUp",
    metric: "ratings_given",
    thresholds: [1, 10, 50, 150, 400],
    names: ["Primera opinión", "Opinólogo", "Voz del público", "Jurado", "Crítico mayor"],
    describe: (n) => (n === 1 ? "Calificá un título." : `Calificá ${n} títulos.`),
  },
  {
    key: "cartas",
    category: "Colección",
    icon: "Layers",
    metric: "cards_collected",
    thresholds: [1, 10, 30, 60, 120],
    names: ["Primera carta", "Mazo", "Coleccionista de cartas", "Álbum completo", "Holográfico"],
    describe: (n) => (n === 1 ? "Conseguí tu primera carta." : `Juntá ${n} cartas coleccionables.`),
  },
  {
    key: "aura-flow",
    category: "Juegos",
    icon: "Brush",
    metric: "aura_flow_rounds",
    thresholds: [1, 10, 50, 150, 500],
    names: [
      "Primer trazo",
      "Equipo creativo",
      "Mano rápida",
      "Artista de sala",
      "Maestro del aura",
    ],
    describe: (n) =>
      n === 1 ? "Jugá tu primera ronda de Aura Flow." : `Jugá ${n} rondas de Aura Flow.`,
  },
  {
    key: "trasnoche",
    category: "Secretos",
    icon: "Moon",
    metric: "late_night_sessions",
    thresholds: [1, 5, 15, 40, 100],
    names: ["Trasnoche", "Búho", "Luz de luna", "Guardia nocturna", "Insomne"],
    describe: (n) =>
      `Mirá algo después de las 2 de la mañana ${n === 1 ? "una vez" : `${n} veces`}.`,
    secretFrom: 1,
  },
  {
    key: "nivel",
    category: "Aura Levels",
    icon: "Sparkles",
    metric: "level_reached",
    thresholds: [5, 10, 20, 35, 50],
    names: ["Chispa", "Resplandor", "Flujo", "Prisma", "Supernova"],
    describe: (n) => `Llegá al nivel ${n}.`,
  },
];

const TIER_XP = [50, 100, 250, 500, 1000] as const;
const TIER_RARITY: readonly Rarity[] = ["COMMON", "COMMON", "RARE", "EPIC", "LEGENDARY"];

export const ACHIEVEMENTS: readonly AchievementDef[] = FAMILIES.flatMap((family) =>
  family.thresholds.map((threshold, i) => ({
    key: `${family.key}-${i + 1}`,
    name: family.names[i] ?? family.key,
    description: family.describe(threshold),
    category: family.category,
    icon: family.icon,
    xp: TIER_XP[i] ?? 50,
    rarity: TIER_RARITY[i] ?? "COMMON",
    secret: family.secretFrom !== undefined && i + 1 >= family.secretFrom,
    metric: family.metric,
    threshold,
  })),
);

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
    label: `${kind[0]?.toUpperCase()}${kind.slice(1)} Aurora ${tier}`,
  };
  if (tier % 5 !== 0) return [premium];
  return [{ tier, premium: false, kind: "xp", label: `+${tier * 10} XP` }, premium];
});
