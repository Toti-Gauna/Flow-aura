import type { z } from "zod";

export const TMDB_API = "https://api.themoviedb.org/3";
export const TMDB_IMAGES = "https://image.tmdb.org/t/p";

export interface TmdbClientOptions {
  /**
   * Clave de la API v3 o token de lectura v4. El token (JWT, empieza con "eyJ") va en
   * `Authorization: Bearer`; la clave v3, como parámetro `api_key`.
   */
  apiKey: string;
  /** Idioma de títulos y sinopsis. Por defecto "es-MX" (español latinoamericano). */
  language?: string;
  /** País para estrenos, cartelera y calificaciones. Por defecto "AR". */
  region?: string;
  fetcher?: typeof fetch;
}

export class TmdbError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
  ) {
    super(`TMDB respondió ${status} en ${path}`);
  }
}

export type TmdbParams = Record<string, string | number | boolean | undefined>;

export class TmdbClient {
  readonly language: string;
  readonly region: string;
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;

  constructor(options: TmdbClientOptions) {
    this.apiKey = options.apiKey;
    this.language = options.language ?? "es-MX";
    this.region = options.region ?? "AR";
    this.fetcher = options.fetcher ?? fetch;
  }

  private get bearer(): boolean {
    return this.apiKey.startsWith("eyJ");
  }

  url(path: string, params: TmdbParams = {}): string {
    const url = new URL(`${TMDB_API}${path}`);
    url.searchParams.set("language", this.language);
    if (!this.bearer) url.searchParams.set("api_key", this.apiKey);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  /** GET validado con zod. Lanza TmdbError si la respuesta no es 2xx. */
  async get<S extends z.ZodType>(
    path: string,
    schema: S,
    params?: TmdbParams,
  ): Promise<z.infer<S>> {
    const response = await this.fetcher(this.url(path, params), {
      headers: {
        accept: "application/json",
        ...(this.bearer ? { authorization: `Bearer ${this.apiKey}` } : {}),
      },
    });
    if (!response.ok) throw new TmdbError(response.status, path);
    return schema.parse(await response.json());
  }

  /** Devuelve null en 404 (título inexistente) y propaga el resto de los errores. */
  async find<S extends z.ZodType>(
    path: string,
    schema: S,
    params?: TmdbParams,
  ): Promise<z.infer<S> | null> {
    try {
      return await this.get(path, schema, params);
    } catch (error) {
      if (error instanceof TmdbError && error.status === 404) return null;
      throw error;
    }
  }
}

/** URL de imagen de TMDB en el tamaño pedido (w185, w500, w1280, original…). */
export function tmdbImage(path: string | null | undefined, size: string): string | null {
  return path ? `${TMDB_IMAGES}/${size}${path}` : null;
}
