import type { Locale } from "@/lib/i18n/locales";

/**
 * Todos los juegos de Aura, en un solo lugar: el hub (`/aura`) los lista desde acá y cada
 * juego vive en su ruta. Para sumar uno: una entrada acá y su página.
 *
 * Tres familias:
 * - `phones`: la pantalla grande (TV o compu) es el tablero y los celulares son los controles.
 * - `online`: cada persona juega desde su dispositivo, en una sala con código.
 * - `motion`: se juega con el cuerpo frente a la cámara (el sensor de movimiento).
 * - `solo`: de a una persona, con control remoto, teclado, mouse o toque.
 */
export type GameKind = "phones" | "online" | "motion" | "solo";

export interface GameEntry {
  slug: string;
  href: string;
  kind: GameKind;
  name: Readonly<Record<Locale, string>>;
  pitch: Readonly<Record<Locale, string>>;
  /** "2 a 8", "1"… */
  players: string;
  /** Dos colores del arte de la tarjeta (hex). */
  colors: readonly [string, string];
  /** Nombre de un ícono de lucide-react (el hub lo resuelve). */
  icon: string;
  /** Textura de la tarjeta, si existe en `public/textures/games/<slug>.webp` (opcional). */
  art?: string;
}

export const GAMES: readonly GameEntry[] = [
  // ── Con los celulares de control ──────────────────────────────────────────────────────
  {
    slug: "aura-flow",
    href: "/games/aura-flow",
    kind: "phones",
    name: { es: "Aura Flow", en: "Aura Flow" },
    pitch: {
      es: "Dibujo y adivinanza en equipo: la tele es la pizarra.",
      en: "Team drawing and guessing: the TV is the board.",
    },
    players: "2–8",
    colors: ["#00ddb3", "#7b5cff"],
    icon: "Brush",
  },
  {
    slug: "ludo",
    href: "/games/ludo",
    kind: "phones",
    name: { es: "Ludo", en: "Ludo" },
    pitch: {
      es: "El clásico de las fichas y el dado, con el dado en tu celular.",
      en: "The classic race of tokens and dice, with the die on your phone.",
    },
    players: "2–4",
    colors: ["#f97316", "#facc15"],
    icon: "Dice5",
  },
  {
    slug: "gran-barrio",
    href: "/games/gran-barrio",
    kind: "phones",
    name: { es: "Gran Barrio", en: "Gran Barrio" },
    pitch: {
      es: "Comprá esquinas, cobrá alquileres y quedate con el barrio.",
      en: "Buy corners, collect rent and take over the neighbourhood.",
    },
    players: "2–6",
    colors: ["#22c55e", "#0ea5e9"],
    icon: "Building2",
  },
  {
    slug: "sabelotodo",
    href: "/games/sabelotodo",
    kind: "phones",
    name: { es: "Sabelotodo", en: "Know-it-all" },
    pitch: {
      es: "Trivia de películas y series: el más rápido con el celular gana.",
      en: "Movie and series trivia: fastest phone wins.",
    },
    players: "2–8",
    colors: ["#d946ef", "#6366f1"],
    icon: "Lightbulb",
  },
  {
    slug: "ruleta",
    href: "/games/ruleta",
    kind: "phones",
    name: { es: "Ruleta del Saber", en: "Wheel of Wits" },
    pitch: {
      es: "Girá la ruleta, respondé desde el celular y juntá las seis insignias.",
      en: "Spin the wheel, answer on your phone and collect all six badges.",
    },
    players: "2–6",
    colors: ["#22c55e", "#0ea5e9"],
    icon: "LoaderPinwheel",
  },
  {
    slug: "generala",
    href: "/games/generala",
    kind: "phones",
    name: { es: "Generala", en: "Generala" },
    pitch: {
      es: "Cinco dados, tres tiros y a anotar: agitá el celular para tirar.",
      en: "Five dice, three rolls, pick your score: shake your phone to roll.",
    },
    players: "1–6",
    colors: ["#ef4444", "#f59e0b"],
    icon: "Dices",
  },
  // ── Online, cada quien en su pantalla ─────────────────────────────────────────────────
  {
    slug: "garabato",
    href: "/games/garabato",
    kind: "online",
    name: { es: "Garabato", en: "Garabato" },
    pitch: {
      es: "Uno dibuja, el resto adivina por chat. Cuanto antes, más puntos.",
      en: "One draws, everyone else guesses in chat. Faster means more points.",
    },
    players: "2–8",
    colors: ["#38bdf8", "#f472b6"],
    icon: "PenTool",
  },
  // ── Con el sensor de movimiento ───────────────────────────────────────────────────────
  {
    slug: "vuelo",
    href: "/games/vuelo",
    kind: "motion",
    name: { es: "Vuelo", en: "Flight" },
    pitch: {
      es: "Abrí los brazos y pilotá un avión entre aros de luz, en 3D.",
      en: "Spread your arms and fly a plane through rings of light, in 3D.",
    },
    players: "1",
    colors: ["#38bdf8", "#f8fafc"],
    icon: "Plane",
  },
  {
    slug: "autos",
    href: "/games/autos",
    kind: "motion",
    name: { es: "Autos", en: "Racing" },
    pitch: {
      es: "Agarrá un volante en el aire y corré de noche por la autopista.",
      en: "Grab a wheel in the air and race down the night highway.",
    },
    players: "1",
    colors: ["#ef4444", "#f97316"],
    icon: "CarFront",
  },
  {
    slug: "arquero",
    href: "/games/arquero",
    kind: "motion",
    name: { es: "Arquero", en: "Goalkeeper" },
    pitch: {
      es: "Atajá los pelotazos con las manos antes de que entren.",
      en: "Block the shots with your hands before they go in.",
    },
    players: "1",
    colors: ["#22c55e", "#facc15"],
    icon: "Goal",
  },
  {
    slug: "ritmo",
    href: "/games/ritmo",
    kind: "motion",
    name: { es: "Ritmo", en: "Rhythm" },
    pitch: {
      es: "Golpeá las notas en el aire al compás de la música.",
      en: "Hit the notes in the air in time with the music.",
    },
    players: "1",
    colors: ["#d946ef", "#00ddb3"],
    icon: "Music",
  },
  {
    slug: "esquive",
    href: "/games/esquive",
    kind: "motion",
    name: { es: "Esquive", en: "Dodge" },
    pitch: {
      es: "Mové el cuerpo para esquivar lo que viene. Cada vez más rápido.",
      en: "Move your body to dodge what's coming. Faster every time.",
    },
    players: "1",
    colors: ["#6366f1", "#38bdf8"],
    icon: "Zap",
  },
  {
    slug: "sable",
    href: "/games/sable",
    kind: "motion",
    name: { es: "Sable", en: "Saber" },
    pitch: {
      es: "Cortá las auras que saltan con la mano. Ojo con las bombas.",
      en: "Slash the leaping auras with your hand. Mind the bombs.",
    },
    players: "1",
    colors: ["#00ddb3", "#facc15"],
    icon: "Sword",
  },
  {
    slug: "guantes",
    href: "/games/guantes",
    kind: "motion",
    name: { es: "Guantes", en: "Gloves" },
    pitch: {
      es: "Pegale a los blancos con los puños y agachate cuando viene el golpe.",
      en: "Punch the targets with your fists and duck when the hit comes.",
    },
    players: "1",
    colors: ["#ef4444", "#7c3aed"],
    icon: "Swords",
  },
  {
    slug: "globos",
    href: "/games/globos",
    kind: "motion",
    name: { es: "Globos", en: "Balloons" },
    pitch: {
      es: "Para los más chicos: reventá los globos con las manos. No se pierde nunca.",
      en: "For the little ones: pop the balloons with your hands. You can't lose.",
    },
    players: "1–2",
    colors: ["#38bdf8", "#f472b6"],
    icon: "PartyPopper",
  },
  {
    slug: "manos",
    href: "/gestos",
    kind: "motion",
    name: { es: "Jugá con las manos", en: "Play with your hands" },
    pitch: {
      es: "Pintá en el aire, reventá burbujas y tocá un theremin.",
      en: "Paint in the air, pop bubbles and play a theremin.",
    },
    players: "1–2",
    colors: ["#7b5cff", "#00ddb3"],
    icon: "Hand",
  },
  // ── De a uno ──────────────────────────────────────────────────────────────────────────
  {
    slug: "memoria",
    href: "/games/memoria",
    kind: "solo",
    name: { es: "Memoria", en: "Memory" },
    pitch: {
      es: "Encontrá las parejas de pósters en la menor cantidad de jugadas.",
      en: "Find the poster pairs in as few moves as you can.",
    },
    players: "1",
    colors: ["#f472b6", "#7b5cff"],
    icon: "LayoutGrid",
  },
  {
    slug: "trivia",
    href: "/games/trivia",
    kind: "solo",
    name: { es: "Trivia", en: "Trivia" },
    pitch: {
      es: "Diez preguntas sobre el catálogo, contra el reloj.",
      en: "Ten questions about the catalogue, against the clock.",
    },
    players: "1",
    colors: ["#facc15", "#ef4444"],
    icon: "CircleHelp",
  },
];

export const GAME_KINDS: readonly GameKind[] = ["phones", "motion", "online", "solo"];

export function gamesOfKind(kind: GameKind): GameEntry[] {
  return GAMES.filter((game) => game.kind === kind);
}

export function findGame(slug: string): GameEntry | undefined {
  return GAMES.find((game) => game.slug === slug);
}
