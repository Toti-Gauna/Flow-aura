import { languageName } from "@/lib/content/languages";
import { capitalize } from "@/lib/i18n/format";
import { DEFAULT_LOCALE, LOCALE_TAGS, type Locale } from "@/lib/i18n/locales";

/**
 * Pistas de audio (doblaje) y de subtítulos tal como las informa el stream, y cómo se
 * muestran en el panel "Audio y subtítulos": nombres legibles ("Español (Latinoamérica)"),
 * el audio original marcado, las variantes con descripción de sonidos ("[CC]") y la pista
 * que corresponde al idioma preferido.
 */

/** Pista de audio cruda (Shaka o el navegador). */
export interface RawAudioTrack {
  /** BCP 47 (`es-419`, `en`) o `und`/vacío si el stream no lo dice. */
  language: string;
  label: string | null;
  /** Roles de DASH/HLS: `main`, `dub`, `description`, `commentary`… */
  roles: readonly string[];
  /** El stream la marca como la principal. */
  primary?: boolean;
  active: boolean;
}

/** Pista de subtítulos cruda. */
export interface RawTextTrack {
  id: string;
  language: string;
  label: string | null;
  /** `subtitle`/`subtitles` o `caption`/`captions`. */
  kind: string | null;
  roles: readonly string[];
  forced?: boolean;
  /** Cargada aparte por el player (subtítulos de demostración), no viene en el stream. */
  sideloaded?: boolean;
  active: boolean;
}

export interface AudioOption {
  id: string;
  label: string;
  active: boolean;
  /** Idioma de la pista (vacío si no se conoce). */
  language: string;
  original: boolean;
  /** Audio común, con audiodescripción o con comentarios. */
  variant: "main" | "description" | "commentary";
}

export interface TextOption {
  id: string;
  label: string;
  active: boolean;
  language: string;
  /** Con descripción de sonidos (closed captions). */
  captions: boolean;
}

export interface AudioOptionsConfig {
  locale?: Locale;
  /** Idioma original del título, si el catálogo lo sabe. */
  originalLanguage?: string | null;
}

const WORDS = {
  es: {
    original: "original",
    originalAudio: "Audio original",
    audio: (index: number) => `Audio ${index}`,
    description: "Audiodescripción",
    commentary: "Comentarios",
    subtitles: (index: number) => `Subtítulos ${index}`,
    demo: "demo",
    latinAmerica: "Latinoamérica",
  },
  en: {
    original: "original",
    originalAudio: "Original audio",
    audio: (index: number) => `Audio ${index}`,
    description: "Audio description",
    commentary: "Commentary",
    subtitles: (index: number) => `Subtitles ${index}`,
    demo: "demo",
    latinAmerica: "Latin America",
  },
} as const;

const regionNames = new Map<Locale, Intl.DisplayNames>();

function regionName(region: string, locale: Locale): string {
  if (region === "419") return WORDS[locale].latinAmerica;
  let names = regionNames.get(locale);
  if (!names) {
    names = new Intl.DisplayNames([LOCALE_TAGS[locale], locale], { type: "region" });
    regionNames.set(locale, names);
  }
  try {
    return names.of(region) ?? region;
  } catch {
    return region;
  }
}

/** ¿El stream no dice el idioma? (`und`, `unknown`, vacío…). */
export function isUnknownLanguage(language: string | null | undefined): boolean {
  return !language || /^(und|unknown|zxx|mul|mis)$/i.test(language);
}

/** Idioma base en minúsculas: `es-419` → `es`. */
export function baseLanguage(language: string): string {
  return language.toLowerCase().split(/[-_]/)[0] ?? "";
}

/** Región de la etiqueta (`es-419` → `419`, `pt-BR` → `BR`), o `null`. */
function languageRegion(language: string): string | null {
  const parts = language.split(/[-_]/).slice(1);
  const region = parts.find((part) => /^([a-z]{2}|\d{3})$/i.test(part));
  return region ? region.toUpperCase() : null;
}

/**
 * Nombre legible de un idioma con su región: "Español (Latinoamérica)", "Portugués
 * (Brasil)", "Inglés". Vacío si el idioma no se conoce.
 */
export function languageLabel(language: string, locale: Locale = DEFAULT_LOCALE): string {
  if (isUnknownLanguage(language)) return "";
  const base = baseLanguage(language);
  let name: string;
  try {
    name = languageName(base, locale);
  } catch {
    name = capitalize(locale, base);
  }
  const region = languageRegion(language);
  return region ? `${name} (${regionName(region, locale)})` : name;
}

const hasRole = (roles: readonly string[], ...wanted: string[]) =>
  roles.some((role) => wanted.includes(role.toLowerCase()));

const isDescription = (roles: readonly string[]) =>
  hasRole(roles, "description", "public.accessibility.describes-video");
const isCommentary = (roles: readonly string[]) => hasRole(roles, "commentary");

/** Identifica una pista de audio entre llamadas (Shaka no siempre les da un id). */
export function audioTrackId(track: Pick<RawAudioTrack, "language" | "label" | "roles">): string {
  return [track.language, track.label ?? "", [...track.roles].sort().join(",")].join("|");
}

/** Sin repetidos (varios bitrates de la misma pista); si una está activa, queda esa. */
function uniqueBy<T extends { active: boolean }>(items: readonly T[], key: (item: T) => string) {
  const seen = new Map<string, T>();
  for (const item of items) {
    const prev = seen.get(key(item));
    if (!prev || (!prev.active && item.active)) seen.set(key(item), item);
  }
  return [...seen.values()];
}

/** Dos opciones con el mismo nombre se distinguen con la etiqueta del stream o un número. */
function disambiguate<T extends { label: string }>(
  options: T[],
  detail: (index: number) => string | null,
): T[] {
  const counts = new Map<string, number>();
  for (const option of options) counts.set(option.label, (counts.get(option.label) ?? 0) + 1);
  const used = new Map<string, number>();
  return options.map((option, index) => {
    if ((counts.get(option.label) ?? 0) < 2) return option;
    const position = (used.get(option.label) ?? 0) + 1;
    used.set(option.label, position);
    const extra = detail(index);
    const suffix = extra && extra !== option.label ? extra : String(position);
    return { ...option, label: `${option.label} · ${suffix}` };
  });
}

/**
 * ¿Cuál es el audio original? El idioma original del título si se conoce; si no, la pista
 * `main` cuando el stream marca otras como `dub`; y si hay un solo audio, es ese (un stream
 * sin doblajes trae el audio con el que se hizo).
 */
function originalIndex(tracks: readonly RawAudioTrack[], originalLanguage?: string | null): number {
  const plain = tracks
    .map((track, index) => ({ track, index }))
    .filter(({ track }) => !isDescription(track.roles) && !isCommentary(track.roles));
  if (originalLanguage && !isUnknownLanguage(originalLanguage)) {
    const wanted = baseLanguage(originalLanguage);
    const match = plain.find(({ track }) => baseLanguage(track.language) === wanted);
    return match ? match.index : -1;
  }
  if (plain.some(({ track }) => hasRole(track.roles, "dub"))) {
    const main = plain.find(
      ({ track }) =>
        !hasRole(track.roles, "dub") && (hasRole(track.roles, "main") || track.primary),
    );
    if (main) return main.index;
    const rest = plain.filter(({ track }) => !hasRole(track.roles, "dub"));
    return rest.length === 1 && rest[0] ? rest[0].index : -1;
  }
  return plain.length === 1 && plain[0] ? plain[0].index : -1;
}

/** Opciones de "Doblaje": una por pista de audio, con nombre legible y el original marcado. */
export function audioOptions(
  tracks: readonly RawAudioTrack[],
  { locale = DEFAULT_LOCALE, originalLanguage }: AudioOptionsConfig = {},
): AudioOption[] {
  const words = WORDS[locale];
  const unique = uniqueBy(tracks, audioTrackId);
  const original = originalIndex(unique, originalLanguage);
  const options = unique.map((track, index): AudioOption => {
    const isOriginal = index === original;
    const name = languageLabel(track.language, locale);
    const manifestLabel = track.label && !isUnknownLanguage(track.label) ? track.label : "";
    let label: string;
    if (name) label = isOriginal ? `${name} (${words.original})` : name;
    else if (isOriginal) label = words.originalAudio;
    else label = manifestLabel || words.audio(index + 1);
    const variant = isDescription(track.roles)
      ? "description"
      : isCommentary(track.roles)
        ? "commentary"
        : "main";
    if (variant === "description") label = `${label} · ${words.description}`;
    if (variant === "commentary") label = `${label} · ${words.commentary}`;
    return {
      id: audioTrackId(track),
      label,
      active: track.active,
      language: isUnknownLanguage(track.language) ? "" : track.language,
      original: isOriginal,
      variant,
    };
  });
  return disambiguate(options, (index) => unique[index]?.label ?? null);
}

const isCaptions = (track: Pick<RawTextTrack, "kind" | "roles">) =>
  /^captions?$/i.test(track.kind ?? "") ||
  hasRole(track.roles, "caption", "captions", "public.accessibility.describes-music-and-sound");

/** Opciones de "Subtítulos" (sin las forzadas): idioma legible y "[CC]" si describen sonidos. */
export function textOptions(
  tracks: readonly RawTextTrack[],
  locale: Locale = DEFAULT_LOCALE,
): TextOption[] {
  const words = WORDS[locale];
  const visible = tracks.filter((track) => !track.forced);
  const unique = uniqueBy(
    visible,
    (track) => `${track.language}|${isCaptions(track) ? "cc" : "sub"}|${track.label ?? ""}`,
  );
  const options = unique.map((track, index): TextOption => {
    const captions = isCaptions(track);
    const manifestLabel = track.label && !isUnknownLanguage(track.label) ? track.label : "";
    let label =
      languageLabel(track.language, locale) || manifestLabel || words.subtitles(index + 1);
    if (captions) label = `${label} [CC]`;
    if (track.sideloaded) label = `${label} · ${words.demo}`;
    return {
      id: track.id,
      label,
      active: track.active,
      language: isUnknownLanguage(track.language) ? "" : track.language,
      captions,
    };
  });
  return disambiguate(options, (index) => unique[index]?.label ?? null);
}

/**
 * La opción que corresponde a un idioma preferido: primero la etiqueta exacta (`es-419`),
 * después el mismo idioma base (`es`), prefiriendo la variante sin región. `null` si no hay.
 */
export function matchLanguage<T extends { language: string }>(
  options: readonly T[],
  preferred: string | null | undefined,
): T | null {
  if (!preferred || isUnknownLanguage(preferred)) return null;
  const wanted = preferred.toLowerCase();
  const exact = options.find((option) => option.language.toLowerCase() === wanted);
  if (exact) return exact;
  const base = baseLanguage(wanted);
  const same = options.filter(
    (option) => option.language !== "" && baseLanguage(option.language) === base,
  );
  return same.find((option) => option.language.toLowerCase() === base) ?? same[0] ?? null;
}
