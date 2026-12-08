import { z } from "zod";

/**
 * Modelo de dominio del catálogo. Lo comparten todos los proveedores (mock, TMDB) y el
 * seed de Prisma; la UI depende solo de estos tipos, nunca del origen de los datos.
 */

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Color hex #rrggbb");

export const auraPaletteSchema = z.tuple([hex, hex, hex]).readonly();

export const titleTypeSchema = z.enum(["movie", "series", "special"]);
export type TitleType = z.infer<typeof titleTypeSchema>;

/** Calificación por edad (escala de INCAA/Argentina). */
export const maturitySchema = z.enum(["ATP", "+13", "+16", "+18"]);
export type Maturity = z.infer<typeof maturitySchema>;

export const qualitySchema = z.enum(["HD", "4K", "HDR", "Dolby Vision", "Dolby Atmos", "5.1"]);
export type Quality = z.infer<typeof qualitySchema>;

export const genreSchema = z.object({ id: z.string(), name: z.string() });
export type Genre = z.infer<typeof genreSchema>;

export const imagesSchema = z.object({
  poster: z.string(),
  backdrop: z.string(),
  logo: z.string().nullable(),
  /** Mapa de profundidad para el parallax 3D del hero (fase 8). */
  depthMap: z.string().nullable(),
});
export type TitleImages = z.infer<typeof imagesSchema>;

export const personSchema = z.object({ name: z.string(), role: z.string() });
export type Person = z.infer<typeof personSchema>;

/** Lo mínimo para una tarjeta de rail. */
export const titleSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  type: titleTypeSchema,
  name: z.string(),
  year: z.number().int(),
  maturity: maturitySchema,
  genres: z.array(z.string()),
  palette: auraPaletteSchema,
  images: imagesSchema,
  qualities: z.array(qualitySchema),
  /** Puntaje del público 0–10. */
  score: z.number().min(0).max(10),
  isNew: z.boolean(),
  isKids: z.boolean(),
  /**
   * Video corto que se puede reproducir en una preview (HLS, DASH o MP4). `null` si el
   * origen solo ofrece trailers embebidos (TMDB enlaza a YouTube).
   */
  previewUrl: z.string().nullable(),
});
export type TitleSummary = z.infer<typeof titleSummarySchema>;

/**
 * Idiomas disponibles (códigos ISO 639-1, como `es` o `en`) y audiodescripción. La ficha los
 * muestra y la búsqueda filtra por idioma de audio.
 */
export const languagesSchema = z.object({
  audio: z.array(z.string()),
  subtitles: z.array(z.string()),
  audioDescription: z.boolean(),
});
export type TitleLanguages = z.infer<typeof languagesSchema>;

export const titleSchema = titleSummarySchema.extend({
  tagline: z.string().nullable(),
  synopsis: z.string(),
  /** Duración en minutos (películas y especiales). */
  durationMinutes: z.number().int().positive().nullable(),
  seasonCount: z.number().int().nonnegative(),
  releaseDate: z.iso.date(),
  cast: z.array(personSchema),
  languages: languagesSchema,
  trailerUrl: z.string().nullable(),
  /** Stream HLS/DASH de la película o del primer episodio. */
  streamUrl: z.string().nullable(),
  /** Próximamente: todavía no se puede reproducir. */
  comingSoon: z.boolean(),
  popularity: z.number().nonnegative(),
});
export type Title = z.infer<typeof titleSchema>;

export const episodeSchema = z.object({
  id: z.string(),
  number: z.number().int().positive(),
  name: z.string(),
  synopsis: z.string(),
  durationMinutes: z.number().int().positive(),
  still: z.string().nullable(),
  streamUrl: z.string().nullable(),
});
export type Episode = z.infer<typeof episodeSchema>;

export const seasonSchema = z.object({
  id: z.string(),
  number: z.number().int().nonnegative(),
  name: z.string(),
  episodes: z.array(episodeSchema),
});
export type Season = z.infer<typeof seasonSchema>;

export const channelSchema = z.object({
  id: z.string(),
  slug: z.string(),
  number: z.number().int().positive(),
  name: z.string(),
  category: z.string(),
  palette: auraPaletteSchema,
  logo: z.string(),
  streamUrl: z.string(),
});
export type Channel = z.infer<typeof channelSchema>;

export const programSchema = z.object({
  id: z.string(),
  channelId: z.string(),
  name: z.string(),
  synopsis: z.string(),
  genre: z.string(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  /** Título del catálogo que se emite, si corresponde. */
  titleSlug: z.string().nullable(),
  isLive: z.boolean(),
});
export type Program = z.infer<typeof programSchema>;

export const railKindSchema = z.enum([
  "top10",
  "new",
  "trending",
  "genre",
  "collection",
  "coming-soon",
  "kids",
]);
export type RailKind = z.infer<typeof railKindSchema>;

export const railSchema = z.object({
  id: z.string(),
  kind: railKindSchema,
  title: z.string(),
  items: z.array(titleSummarySchema),
});
export type Rail = z.infer<typeof railSchema>;

export interface Page<T> {
  items: T[];
  page: number;
  totalPages: number;
  totalItems: number;
}

export type TitleSort = "popularity" | "newest" | "score" | "name";

export interface TitleQuery {
  type?: TitleType;
  genre?: string;
  kids?: boolean;
  sort?: TitleSort;
  /** 1-based. */
  page?: number;
  pageSize?: number;
}

export interface TimeRange {
  from: Date;
  to: Date;
}

/** Aviso de origen que la UI debe mostrar (TMDB exige atribución). */
export interface Attribution {
  name: string;
  notice: string;
  url: string;
}

/**
 * Origen del catálogo. Toda la app lee contenido a través de esta interfaz.
 * Devuelve `null` (no excepciones) cuando algo no existe.
 */
export interface ContentProvider {
  readonly id: "mock" | "tmdb";
  readonly attribution: Attribution | null;
  getGenres(): Promise<Genre[]>;
  getTitle(slug: string): Promise<Title | null>;
  getTitles(query?: TitleQuery): Promise<Page<TitleSummary>>;
  getSeasons(slug: string): Promise<Season[]>;
  getSimilar(slug: string, limit?: number): Promise<TitleSummary[]>;
  getFeatured(): Promise<Title>;
  /** Destacados del hero de la Home (rotan en el cliente). Al menos uno. */
  getBillboard(limit?: number): Promise<Title[]>;
  getTop10(): Promise<TitleSummary[]>;
  getHomeRails(): Promise<Rail[]>;
  search(query: string, limit?: number): Promise<TitleSummary[]>;
  getChannels(): Promise<Channel[]>;
  getSchedule(channelSlug: string, range: TimeRange): Promise<Program[]>;
}

export { pickSummary } from "./summary";

/** Reduce un título completo a su versión de tarjeta. */
export function toSummary(title: Title): TitleSummary {
  return titleSummarySchema.parse(title);
}
