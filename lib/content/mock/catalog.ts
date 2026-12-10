import { z } from "zod";

import { DEFAULT_AURA, type AuraPalette } from "@/lib/aura/extract";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";

import {
  auraPaletteSchema,
  type Episode,
  type Maturity,
  type Person,
  type Quality,
  type Season,
  type Title,
  type TitleLanguages,
} from "../types";
import { artColors } from "./art";
import type { GenreId } from "./genres";
import palettes from "./palettes.json";
import { createRandom, hashString, slugify, type Random } from "./random";
import { TITLE_SEEDS, type TitleSeed } from "./seeds";
import { demoStream } from "./streams";
import {
  episodeName,
  episodeSynopsis,
  fullName,
  synopsisFor,
  taglineFor,
  FIRST_NAMES,
} from "./text";

/**
 * Catálogo mock completo, derivado de TITLE_SEEDS. Las rutas de imágenes son relativas a
 * la raíz del sitio; el proveedor les antepone el basePath.
 */

/** Fecha de referencia del catálogo: los "nuevos" son de este año. */
export const CATALOG_YEAR = 2026;

/** Paletas precalculadas por scripts/content-art.ts, validadas al cargar. */
const extracted: Partial<Record<string, AuraPalette>> = z
  .object({ titles: z.record(z.string(), auraPaletteSchema) })
  .parse(palettes).titles;

function maturityFor(seed: TitleSeed, random: Random): Maturity {
  if (seed.kids) return "ATP";
  const genres = new Set<GenreId>(seed.genres);
  if (genres.has("terror")) return random.pick(["+16", "+18"] as const);
  if (genres.has("thriller") || genres.has("crimen")) return random.pick(["+13", "+16"] as const);
  if (genres.has("documental") || genres.has("familia")) return "ATP";
  return random.pick(["ATP", "+13", "+13"] as const);
}

function qualitiesFor(random: Random): Quality[] {
  const list: Quality[] = ["HD"];
  if (random.chance(0.6)) {
    list.push("4K");
    if (random.chance(0.7)) list.push("HDR");
    if (list.includes("HDR") && random.chance(0.35)) list.push("Dolby Vision");
  }
  if (random.chance(0.4)) list.push("Dolby Atmos");
  else if (random.chance(0.5)) list.push("5.1");
  return list;
}

function yearFor(seed: TitleSeed, random: Random): number {
  if (seed.comingSoon) return CATALOG_YEAR + 1;
  if (seed.isNew) return CATALOG_YEAR;
  // Más títulos recientes que viejos.
  return CATALOG_YEAR - 1 - Math.floor(random.next() ** 2 * 26);
}

const ROLES = {
  es: { director: "Dirección", interview: "Testimonio", voice: (name: string) => `Voz de ${name}` },
  en: {
    director: "Director",
    interview: "Interviewee",
    voice: (name: string) => `Voice of ${name}`,
  },
} as const;

function castFor(seed: TitleSeed, random: Random, locale: Locale): Person[] {
  const size = random.int(4, 6);
  const primary = seed.genres[0];
  const roles = ROLES[locale];
  return Array.from({ length: size }, (_, i) => {
    const name = fullName(random);
    if (primary === "documental") return { name, role: i === 0 ? roles.director : roles.interview };
    const character = random.pick(FIRST_NAMES);
    return { name, role: primary === "animacion" ? roles.voice(character) : character };
  });
}

/** Idioma original: mitad producciones locales, el resto sobre todo en inglés. */
const ORIGINAL_LANGUAGES = ["es", "es", "es", "es", "es", "en", "en", "en", "en", "pt"] as const;

/** Audio original + doblaje latino; subtítulos y audiodescripción según el título. */
function languagesFor(seed: TitleSeed, random: Random): TitleLanguages {
  const original = seed.kids ? "es" : random.pick(ORIGINAL_LANGUAGES);
  const audio = unique([original, "es", ...(random.next() < 0.35 ? ["en"] : [])]);
  const subtitles = unique([
    "es",
    ...(random.next() < 0.7 ? ["en"] : []),
    ...(random.next() < 0.4 ? ["pt"] : []),
  ]);
  return { audio, subtitles, audioDescription: seed.kids || random.next() < 0.4 };
}

function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)];
}

function episodeLength(seed: TitleSeed, random: Random): number {
  if (seed.genres.includes("animacion")) return random.int(11, 24);
  if (seed.genres[0] === "comedia") return random.int(22, 32);
  return random.int(40, 58);
}

function buildSeasons(seed: TitleSeed, slug: string, count: number, locale: Locale): Season[] {
  const random = createRandom(`seasons:${slug}`);
  return Array.from({ length: count }, (_, s) => {
    const number = s + 1;
    const size = random.int(6, 10);
    const episodes: Episode[] = Array.from({ length: size }, (_, e) => ({
      id: `${slug}-t${number}e${e + 1}`,
      number: e + 1,
      name: episodeName(s === 0 ? e : e + 1, random, locale),
      synopsis: episodeSynopsis(random, locale),
      durationMinutes: episodeLength(seed, random),
      still: null,
      streamUrl: demoStream(hashString(`${slug}-${number}-${e}`)),
    }));
    const name = locale === "en" ? `Season ${number}` : `Temporada ${number}`;
    return { id: `${slug}-t${number}`, number, name, episodes };
  });
}

interface CatalogEntry {
  title: Title;
  seasons: Season[];
}

function buildEntry(seed: TitleSeed, index: number, locale: Locale): CatalogEntry {
  const slug = slugify(seed.name);
  const random = createRandom(`title:${slug}`);
  const year = yearFor(seed, random);
  const month = seed.comingSoon ? random.int(2, 9) : random.int(1, 12);
  const day = random.int(1, 28);
  const seasonCount = seed.type === "series" ? random.int(1, 4) : 0;
  const palette =
    extracted[slug] ??
    (artColors({ slug, name: seed.name, type: seed.type, genres: seed.genres }) as AuraPalette);
  const title: Title = {
    id: `t${String(index + 1).padStart(3, "0")}`,
    slug,
    type: seed.type,
    name: seed.name,
    year,
    maturity: maturityFor(seed, random),
    genres: [...seed.genres],
    palette: palette ?? DEFAULT_AURA,
    images: {
      poster: `/content/posters/${slug}.svg`,
      backdrop: `/content/backdrops/${slug}.svg`,
      logo: null,
      depthMap: null,
    },
    qualities: qualitiesFor(random),
    score: Math.round((6 + random.next() * 3.4) * 10) / 10,
    isNew: seed.isNew,
    isKids: seed.kids,
    tagline: taglineFor(random, locale),
    synopsis: synopsisFor(seed.genres[0] ?? "drama", random, locale),
    durationMinutes:
      seed.type === "movie"
        ? random.int(82, 148)
        : seed.type === "special"
          ? random.int(45, 110)
          : null,
    seasonCount,
    releaseDate: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    cast: castFor(seed, random, locale),
    languages: languagesFor(seed, createRandom(`languages:${slug}`)),
    trailerUrl: demoStream(hashString(`trailer:${slug}`)),
    previewUrl: demoStream(hashString(`trailer:${slug}`)),
    streamUrl: seed.comingSoon ? null : demoStream(hashString(slug)),
    comingSoon: seed.comingSoon,
    popularity: Math.round((seed.isNew ? 60 : 0) + random.next() * (seed.isNew ? 40 : 90)),
  };
  return { title, seasons: buildSeasons(seed, slug, seasonCount, locale) };
}

const cached = new Map<Locale, CatalogEntry[]>();

/**
 * Las 120 entradas del catálogo en un idioma (se construyen una vez y se reutilizan). Los
 * nombres son los originales en los dos idiomas; cambian sinopsis, elenco y episodios.
 */
export function catalog(locale: Locale = DEFAULT_LOCALE): readonly CatalogEntry[] {
  let entries = cached.get(locale);
  if (!entries) {
    entries = TITLE_SEEDS.map((seed, index) => buildEntry(seed, index, locale));
    cached.set(locale, entries);
  }
  return entries;
}
