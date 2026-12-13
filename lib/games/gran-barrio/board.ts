/**
 * Gran Barrio: el tablero. Un anillo de 28 casilleros alrededor de la plaza de una ciudad
 * rioplatense imaginaria: 18 locales (6 cuadras de 3), 3 líneas de colectivo, 2 servicios,
 * 3 Sorpresas, La Plaza (salida y sueldo) y La Siesta.
 *
 * Acá solo hay números y claves: los nombres visibles viven en `components/games/gran-barrio/copy.ts`.
 */
export type SpaceKind = "plaza" | "lot" | "line" | "service" | "surprise" | "siesta";

export interface Space {
  kind: SpaceKind;
  /** Clave del nombre (ver `copy.ts`). */
  key: string;
  /** Precio de compra (locales, colectivos y servicios). */
  price: number;
  /** Cuadra (0–5), solo locales. */
  cuadra: number;
}

export const SPACE_COUNT = 28;
export const CUADRA_COUNT = 6;
export const START_CASH = 2000;
export const SALARY = 200;
export const WAKE_FEE = 50;
export const MAX_LEVEL = 3;
export const LINE_FEES = [0, 30, 70, 150] as const;
export const SERVICE_FACTORS = [0, 5, 12] as const;
/** La renta de un local se multiplica según sus mejoras (0 = sin mejoras). */
export const LEVEL_FACTORS = [1, 4, 9, 16] as const;

/** Color de cada cuadra (paleta propia: coral, ámbar, lima, turquesa, celeste, violeta). */
export const CUADRA_COLORS = [
  "#ff7a66",
  "#ffc23d",
  "#a3e635",
  "#2dd4bf",
  "#60a5fa",
  "#c084fc",
] as const;

const lot = (key: string, cuadra: number, price: number): Space => ({
  kind: "lot",
  key,
  price,
  cuadra,
});
const other = (kind: SpaceKind, key: string, price = 0): Space => ({
  kind,
  key,
  price,
  cuadra: -1,
});

export const SPACES: readonly Space[] = [
  other("plaza", "plaza"),
  lot("kiosco", 0, 80),
  lot("verduleria", 0, 80),
  other("surprise", "sorpresa"),
  lot("ferreteria", 0, 100),
  other("line", "linea12", 150),
  lot("panaderia", 1, 120),
  lot("libreria", 1, 120),
  other("service", "usina", 120),
  lot("bicicleteria", 1, 140),
  lot("heladeria", 2, 160),
  other("surprise", "sorpresa"),
  lot("pizzeria", 2, 160),
  lot("vivero", 2, 180),
  other("siesta", "siesta"),
  lot("cafe", 3, 200),
  other("line", "linea47", 150),
  lot("disqueria", 3, 200),
  lot("jugueteria", 3, 220),
  lot("cine", 4, 240),
  other("surprise", "sorpresa"),
  lot("teatro", 4, 240),
  other("service", "aguas", 120),
  lot("parrilla", 4, 260),
  other("line", "linea108", 150),
  lot("hotel", 5, 300),
  lot("galeria", 5, 300),
  lot("club", 5, 340),
];

export const SIESTA_SPACE = SPACES.findIndex((space) => space.kind === "siesta");

/** Casilleros de cada cuadra. */
export const CUADRAS: readonly (readonly number[])[] = Array.from(
  { length: CUADRA_COUNT },
  (_, c) => SPACES.flatMap((space, index) => (space.cuadra === c ? [index] : [])),
);
export const LINES: readonly number[] = SPACES.flatMap((s, i) => (s.kind === "line" ? [i] : []));
export const SERVICES: readonly number[] = SPACES.flatMap((s, i) =>
  s.kind === "service" ? [i] : [],
);

export const isProperty = (space: number): boolean => (SPACES[space]?.price ?? 0) > 0;
/** Lo que cuesta cada mejora en una cuadra. */
export const upgradeCost = (cuadra: number): number => 50 + 25 * cuadra;
export const baseRent = (space: number): number => Math.round((SPACES[space]?.price ?? 0) / 10);
export const mortgageValue = (space: number): number => Math.floor((SPACES[space]?.price ?? 0) / 2);
/** Levantar una hipoteca cuesta lo prestado más un 10 %. */
export const liftCost = (space: number): number => Math.ceil(mortgageValue(space) * 1.1);

/** Cartas de Sorpresa. El texto de cada una está en `copy.ts`, por `key`. */
export type CardEffect =
  | { kind: "gain"; n: number }
  | { kind: "pay"; n: number }
  | { kind: "moveTo"; space: number }
  | { kind: "advance"; n: number }
  | { kind: "back"; n: number }
  | { kind: "siesta" }
  | { kind: "collectEach"; n: number }
  | { kind: "payEach"; n: number }
  | { kind: "holiday" }
  | { kind: "perUpgrade"; n: number }
  | { kind: "gainPerLot"; n: number };

export interface Card {
  key: string;
  effect: CardEffect;
}

const at = (key: string): number => SPACES.findIndex((space) => space.key === key);

export const CARDS: readonly Card[] = [
  { key: "asado", effect: { kind: "gain", n: 100 } },
  { key: "feria", effect: { kind: "gain", n: 50 } },
  { key: "reintegro", effect: { kind: "gain", n: 150 } },
  { key: "saco", effect: { kind: "gain", n: 20 } },
  { key: "tele", effect: { kind: "gain", n: 200 } },
  { key: "rifa", effect: { kind: "gain", n: 120 } },
  { key: "termotanque", effect: { kind: "pay", n: 50 } },
  { key: "rampa", effect: { kind: "pay", n: 100 } },
  { key: "facturas", effect: { kind: "pay", n: 80 } },
  { key: "vereda", effect: { kind: "pay", n: 40 } },
  { key: "apagon", effect: { kind: "pay", n: 60 } },
  { key: "sueldo", effect: { kind: "moveTo", space: 0 } },
  { key: "bondi", effect: { kind: "moveTo", space: at("linea12") } },
  { key: "estreno", effect: { kind: "moveTo", space: at("cine") } },
  { key: "antojo", effect: { kind: "moveTo", space: at("heladeria") } },
  { key: "viento", effect: { kind: "advance", n: 4 } },
  { key: "llaves", effect: { kind: "back", n: 3 } },
  { key: "almuerzo", effect: { kind: "siesta" } },
  { key: "cumple", effect: { kind: "collectEach", n: 30 } },
  { key: "guitarreada", effect: { kind: "collectEach", n: 20 } },
  { key: "cafes", effect: { kind: "payEach", n: 25 } },
  { key: "feriado", effect: { kind: "holiday" } },
  { key: "inspeccion", effect: { kind: "perUpgrade", n: 30 } },
  { key: "temporada", effect: { kind: "gainPerLot", n: 20 } },
];
