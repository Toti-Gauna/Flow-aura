import type { z } from "zod";

export const TMDB_API = "https://api.themoviedb.org/3";
export const TMDB_IMAGES = "https://image.tmdb.org/t/p";

/** Idioma de TMDB si no se elige otro: español latinoamericano. */
export const TMDB_DEFAULT_LANGUAGE = "es-MX";

export interface TmdbClientOptions {
  /**
   * Clave de la API v3 o token de lectura v4. El token (JWT, empieza con "eyJ") va en
   * `Authorization: Bearer`; la clave v3, como parámetro `api_key`.
   */
  apiKey?: string;
  /** Idioma de títulos y sinopsis. Por defecto "es-MX" (español latinoamericano). */
  language?: string;
  /** País para estrenos, cartelera y calificaciones. Por defecto "AR". */
  region?: string;
  fetcher?: typeof fetch;
  /** Otra URL base de la API o de las imágenes (un proxy propio, o un TMDB falso en pruebas). */
  apiUrl?: string;
  imagesUrl?: string;
  /**
   * Carpeta para cachear respuestas en disco. El build la usa para que los workers de Next
   * (y los builds siguientes) no repitan pedidos.
   */
  cacheDir?: string;
  /**
   * Snapshot del catálogo versionado en el repo (`content/tmdb`). Se lee antes que la red y
   * no vence. En modo `record`, cada respuesta nueva se guarda ahí (podada por el schema);
   * en modo `read`, sin clave de la API, un pedido que no está en el snapshot falla.
   */
  snapshot?: { dir: string; mode: "read" | "record" };
  /** Pedidos simultáneos como máximo. Por defecto 8. */
  concurrency?: number;
  /** Espera base entre reintentos (ms). Por defecto 500; los tests la bajan a 0. */
  retryDelayMs?: number;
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

/** Respuestas en memoria: suficiente para no repetir pedidos dentro de un render. */
const MEMORY_TTL_MS = 10 * 60_000;
const MEMORY_MAX = 2000;
/** En disco (solo build): el catálogo cambia, pero no tanto entre builds del mismo día. */
const DISK_TTL_MS = 12 * 60 * 60_000;
const RETRIES = 3;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Semáforo simple: a lo sumo `limit` tareas a la vez. */
function limiter(limit: number) {
  let active = 0;
  const queue: (() => void)[] = [];
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active >= limit) await new Promise<void>((resolve) => queue.push(resolve));
    active++;
    try {
      return await task();
    } finally {
      active--;
      queue.shift()?.();
    }
  };
}

export class TmdbClient {
  readonly language: string;
  readonly region: string;
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;
  private readonly apiUrl: string;
  private readonly imagesUrl: string;
  private readonly cacheDir: string | undefined;
  private readonly snapshot: TmdbClientOptions["snapshot"];
  private readonly retryDelayMs: number;
  private readonly run: ReturnType<typeof limiter>;
  private readonly memory = new Map<string, { at: number; value: Promise<unknown> }>();

  constructor(options: TmdbClientOptions) {
    this.apiKey = options.apiKey ?? "";
    this.language = options.language ?? TMDB_DEFAULT_LANGUAGE;
    this.region = options.region ?? "AR";
    this.fetcher = options.fetcher ?? fetch;
    this.apiUrl = (options.apiUrl ?? TMDB_API).replace(/\/$/, "");
    this.imagesUrl = (options.imagesUrl ?? TMDB_IMAGES).replace(/\/$/, "");
    this.cacheDir = options.cacheDir;
    this.snapshot = options.snapshot;
    this.retryDelayMs = options.retryDelayMs ?? 500;
    this.run = limiter(options.concurrency ?? 8);
  }

  private get bearer(): boolean {
    return this.apiKey.startsWith("eyJ");
  }

  url(path: string, params: TmdbParams = {}): string {
    const url = new URL(`${this.apiUrl}${path}`);
    url.searchParams.set("language", this.language);
    if (this.apiKey && !this.bearer) url.searchParams.set("api_key", this.apiKey);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  /** URL de una imagen en el tamaño pedido (w185, w500, w1280, original…). */
  image(path: string | null | undefined, size: string): string | null {
    return path ? `${this.imagesUrl}/${size}${path}` : null;
  }

  /**
   * GET validado con zod. Repite pedidos iguales desde la cache, reintenta los 429 y 5xx
   * (respetando `Retry-After`) y lanza TmdbError con el resto de los errores.
   */
  async get<S extends z.ZodType>(
    path: string,
    schema: S,
    params?: TmdbParams,
  ): Promise<z.infer<S>> {
    const url = this.url(path, params);
    const hit = this.memory.get(url);
    if (hit && Date.now() - hit.at < MEMORY_TTL_MS) return schema.parse(await hit.value);
    const value = this.fetchJson(url, path, schema);
    if (this.memory.size >= MEMORY_MAX) {
      const oldest = this.memory.keys().next().value;
      if (oldest !== undefined) this.memory.delete(oldest);
    }
    this.memory.set(url, { at: Date.now(), value });
    // Un error no queda cacheado: el próximo pedido vuelve a intentar.
    value.catch(() => this.memory.delete(url));
    return schema.parse(await value);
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

  /**
   * Resultado calculado a partir de TMDB (por ejemplo, el aura de un póster) guardado en la
   * cache de disco, si hay. Sin carpeta de cache, lo calcula siempre.
   */
  async remember<T>(key: string, compute: () => Promise<T>): Promise<T> {
    const cached = await this.readCached(key, (value) => value);
    if (cached !== undefined) return cached as T;
    const value = await compute();
    await this.store(key, value);
    return value;
  }

  /**
   * Snapshot primero (no vence) y después la cache del build. Grabando, lo que sale de la
   * cache también entra al snapshot, pasado por `prune` (el schema del pedido).
   */
  private async readCached(key: string, prune: (value: unknown) => unknown): Promise<unknown> {
    const snapshot = this.snapshot && (await readJson(this.snapshot.dir, key));
    if (snapshot !== undefined) return snapshot;
    const cached = this.cacheDir ? await readJson(this.cacheDir, key, DISK_TTL_MS) : undefined;
    if (cached === undefined) return undefined;
    if (this.snapshot?.mode !== "record") return cached;
    const pruned = prune(cached);
    await writeJson(this.snapshot.dir, key, pruned);
    return pruned;
  }

  private async store(key: string, value: unknown): Promise<void> {
    if (this.snapshot?.mode === "record") await writeJson(this.snapshot.dir, key, value);
    if (this.cacheDir) await writeJson(this.cacheDir, key, value);
  }

  private async fetchJson(url: string, path: string, schema: z.ZodType): Promise<unknown> {
    const cached = await this.readCached(url, (value) => schema.parse(value));
    if (cached !== undefined) return cached;
    // Sin clave, solo vale lo que está en el snapshot.
    if (!this.apiKey) throw new TmdbError(404, path);
    for (let attempt = 0; ; attempt++) {
      const response = await this.run(() =>
        this.fetcher(url, {
          headers: {
            accept: "application/json",
            ...(this.bearer ? { authorization: `Bearer ${this.apiKey}` } : {}),
          },
        }),
      );
      const retryable = response.status === 429 || response.status >= 500;
      if (retryable && attempt < RETRIES) {
        const retryAfter = Number(response.headers.get("retry-after"));
        await sleep(
          Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : this.retryDelayMs * 2 ** attempt,
        );
        continue;
      }
      if (!response.ok) throw new TmdbError(response.status, path);
      // Se guarda lo que valida el schema: el snapshot queda con los campos que se usan.
      const body: unknown = schema.parse(await response.json());
      await this.store(url, body);
      return body;
    }
  }
}

/**
 * Clave de cache estable: sin la clave de la API (la cache no depende de quién la pidió) y
 * sin la fecha del día en los filtros de `/discover` (un snapshot sirve al día siguiente).
 */
export function cacheKey(key: string): string {
  return key
    .replace(/([?&])api_key=[^&]*&?/, "$1")
    .replace(/([?&][\w.]+\.(?:lte|gte))=\d{4}-\d{2}-\d{2}/g, "$1=today")
    .replace(/[?&]$/, "");
}

async function fileFor(dir: string, key: string): Promise<string> {
  const { createHash } = await import("node:crypto");
  const { join } = await import("node:path");
  return join(dir, `${createHash("sha1").update(cacheKey(key)).digest("hex")}.json`);
}

async function readJson(dir: string, key: string, ttlMs?: number): Promise<unknown> {
  try {
    const { readFile, stat } = await import("node:fs/promises");
    const file = await fileFor(dir, key);
    if (ttlMs !== undefined && Date.now() - (await stat(file)).mtimeMs > ttlMs) return undefined;
    return JSON.parse(await readFile(file, "utf8")) as unknown;
  } catch {
    return undefined;
  }
}

async function writeJson(dir: string, key: string, value: unknown): Promise<void> {
  try {
    const { mkdir, rename, writeFile } = await import("node:fs/promises");
    const file = await fileFor(dir, key);
    await mkdir(dir, { recursive: true });
    // Varios workers del build escriben a la vez: se escribe aparte y se renombra.
    const temp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}`;
    await writeFile(temp, JSON.stringify(value));
    await rename(temp, file);
  } catch {
    // La cache en disco es una optimización: si falla, se sigue sin ella.
  }
}

/** URL de imagen de TMDB en el tamaño pedido (w185, w500, w1280, original…). */
export function tmdbImage(path: string | null | undefined, size: string): string | null {
  return path ? `${TMDB_IMAGES}/${size}${path}` : null;
}
