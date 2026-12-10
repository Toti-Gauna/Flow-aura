/**
 * Idiomas de Aura. El español rioplatense es el idioma por defecto y vive sin prefijo
 * (`/home`); el inglés vive bajo `/en` (`/en/home`). Las rutas son las mismas en los dos.
 */
export const LOCALES = ["es", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "es";

/** Etiqueta BCP 47: `<html lang>`, `Intl` y el reconocimiento de voz. */
export const LOCALE_TAGS: Readonly<Record<Locale, string>> = { es: "es-AR", en: "en-US" };

/** Nombre de cada idioma en su propio idioma (para el selector). */
export const LOCALE_NAMES: Readonly<Record<Locale, string>> = { es: "Español", en: "English" };

/** Idioma elegido (o detectado en la primera visita) en este navegador. */
export const LOCALE_STORAGE_KEY = "flow-aura:locale";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Prefijo de ruta de un idioma (`""` para el español). */
export function localePrefix(locale: Locale): string {
  return locale === DEFAULT_LOCALE ? "" : `/${locale}`;
}

/** Idioma de una ruta de la app (sin `basePath`): `/en/...` es inglés, el resto español. */
export function localeFromPath(pathname: string): Locale {
  for (const locale of LOCALES) {
    if (locale === DEFAULT_LOCALE) continue;
    if (pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)) return locale;
  }
  return DEFAULT_LOCALE;
}

/** La ruta sin el prefijo de idioma: `/en/home` → `/home`, `/en` → `/`. */
export function stripLocale(pathname: string): string {
  const locale = localeFromPath(pathname);
  if (locale === DEFAULT_LOCALE) return pathname || "/";
  const rest = pathname.slice(locale.length + 1);
  return rest === "" ? "/" : rest;
}

/** ¿Es una ruta interna de la app (absoluta, sin origen)? */
function isInternal(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}

/**
 * Una ruta interna en el idioma pedido (con su query y su hash). Las direcciones externas,
 * relativas o solo con `?`/`#` quedan como están.
 */
export function localizePath(href: string, locale: Locale): string {
  if (!isInternal(href)) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const tail = cut === -1 ? "" : href.slice(cut);
  const bare = stripLocale(path);
  const prefix = localePrefix(locale);
  if (!prefix) return `${bare}${tail}`;
  return `${prefix}${bare === "/" ? "" : bare}${tail}`;
}

/** La misma pantalla en otro idioma. */
export function switchLocalePath(pathname: string, locale: Locale): string {
  return localizePath(pathname, locale);
}

/**
 * El idioma que prefiere el navegador entre los de Aura: el primero de su lista que sea
 * español o inglés; si no hay ninguno, el español.
 */
export function preferredLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const base = language.toLowerCase().split("-")[0];
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}
