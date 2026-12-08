import { z } from "zod";

/**
 * Respuestas de la API v3 de TMDB (solo los campos que usamos). TMDB omite o manda
 * `null` en muchos campos según el título: todo lo opcional se valida como tal.
 */

const nullableString = z.string().nullish();

export const tmdbGenreSchema = z.object({ id: z.number(), name: z.string() });

export const tmdbListItemSchema = z.object({
  id: z.number(),
  media_type: z.enum(["movie", "tv", "person"]).optional(),
  title: z.string().optional(),
  name: z.string().optional(),
  overview: z.string().optional().default(""),
  poster_path: nullableString,
  backdrop_path: nullableString,
  genre_ids: z.array(z.number()).optional().default([]),
  release_date: z.string().optional(),
  first_air_date: z.string().optional(),
  vote_average: z.number().optional().default(0),
  popularity: z.number().optional().default(0),
  adult: z.boolean().optional().default(false),
  original_language: z.string().optional(),
});
export type TmdbListItem = z.infer<typeof tmdbListItemSchema>;

export const tmdbPageSchema = z.object({
  page: z.number(),
  results: z.array(tmdbListItemSchema),
  total_pages: z.number(),
  total_results: z.number(),
});
export type TmdbPage = z.infer<typeof tmdbPageSchema>;

const spokenLanguagesSchema = z
  .array(z.object({ iso_639_1: z.string() }))
  .optional()
  .default([]);

const castSchema = z.object({ name: z.string(), character: z.string().optional().default("") });

const videosSchema = z
  .object({
    results: z.array(
      z.object({
        key: z.string(),
        site: z.string(),
        type: z.string(),
        official: z.boolean().optional(),
      }),
    ),
  })
  .optional();

/** Logos del título (`append_to_response=images`): PNG/SVG con fondo transparente. */
const imagesSchema = z
  .object({
    logos: z
      .array(
        z.object({
          file_path: z.string(),
          iso_639_1: z.string().nullish(),
          aspect_ratio: z.number().optional().default(1),
        }),
      )
      .optional()
      .default([]),
  })
  .optional();

export const tmdbMovieSchema = tmdbListItemSchema.extend({
  genres: z.array(tmdbGenreSchema).optional().default([]),
  runtime: z.number().nullish(),
  spoken_languages: spokenLanguagesSchema,
  tagline: nullableString,
  credits: z.object({ cast: z.array(castSchema) }).optional(),
  videos: videosSchema,
  images: imagesSchema,
  release_dates: z
    .object({
      results: z.array(
        z.object({
          iso_3166_1: z.string(),
          release_dates: z.array(z.object({ certification: z.string() })),
        }),
      ),
    })
    .optional(),
});
export type TmdbMovie = z.infer<typeof tmdbMovieSchema>;

export const tmdbTvSchema = tmdbListItemSchema.extend({
  genres: z.array(tmdbGenreSchema).optional().default([]),
  tagline: nullableString,
  number_of_seasons: z.number().optional().default(0),
  spoken_languages: spokenLanguagesSchema,
  episode_run_time: z.array(z.number()).optional().default([]),
  seasons: z
    .array(
      z.object({
        season_number: z.number(),
        name: z.string(),
        episode_count: z.number().optional(),
      }),
    )
    .optional()
    .default([]),
  credits: z.object({ cast: z.array(castSchema) }).optional(),
  videos: videosSchema,
  images: imagesSchema,
  content_ratings: z
    .object({ results: z.array(z.object({ iso_3166_1: z.string(), rating: z.string() })) })
    .optional(),
});
export type TmdbTv = z.infer<typeof tmdbTvSchema>;

/**
 * Episodios por temporada como máximo. TMDB tiene programas diarios con cientos o miles de
 * episodios en una "temporada": la ficha muestra los primeros y el snapshot no se infla.
 */
export const MAX_EPISODES_PER_SEASON = 40;

export const tmdbSeasonSchema = z.object({
  id: z.number(),
  season_number: z.number(),
  name: z.string(),
  episodes: z
    .array(
      z.object({
        id: z.number(),
        episode_number: z.number(),
        name: z.string(),
        overview: z.string().optional().default(""),
        runtime: z.number().nullish(),
        spoken_languages: spokenLanguagesSchema,
        still_path: nullableString,
      }),
    )
    .transform((episodes) => episodes.slice(0, MAX_EPISODES_PER_SEASON)),
});
export type TmdbSeason = z.infer<typeof tmdbSeasonSchema>;

export const tmdbGenreListSchema = z.object({ genres: z.array(tmdbGenreSchema) });
