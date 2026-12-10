import { LOCALE_TAGS, type Locale } from "./locales";

/**
 * Formatos con `Intl` según el idioma. Los formateadores se crean una vez por idioma y
 * opción (crearlos es caro, sobre todo en TV).
 */
const cache = new Map<string, unknown>();

function memo<T>(key: string, make: () => T): T {
  const hit = cache.get(key) as T | undefined;
  if (hit) return hit;
  const value = make();
  cache.set(key, value);
  return value;
}

export function numberFormat(locale: Locale, options: Intl.NumberFormatOptions = {}) {
  return memo(
    `n:${locale}:${JSON.stringify(options)}`,
    () => new Intl.NumberFormat(LOCALE_TAGS[locale], options),
  );
}

export function dateFormat(locale: Locale, options: Intl.DateTimeFormatOptions) {
  return memo(
    `d:${locale}:${JSON.stringify(options)}`,
    () => new Intl.DateTimeFormat(LOCALE_TAGS[locale], options),
  );
}

export function relativeFormat(locale: Locale) {
  return memo(
    `r:${locale}`,
    () => new Intl.RelativeTimeFormat(LOCALE_TAGS[locale], { numeric: "auto" }),
  );
}

export function listFormat(locale: Locale, type: Intl.ListFormatType = "conjunction") {
  return memo(`l:${locale}:${type}`, () => new Intl.ListFormat(LOCALE_TAGS[locale], { type }));
}

/** 10.528 en español, 10,528 en inglés. */
export function formatNumber(locale: Locale, value: number, options?: Intl.NumberFormatOptions) {
  return numberFormat(locale, options).format(value);
}

/** Lista con "y"/"and": "Drama, Comedia y Thriller". */
export function formatList(locale: Locale, items: readonly string[]) {
  return listFormat(locale).format(items);
}

/** Mayúscula inicial respetando el idioma. */
export function capitalize(locale: Locale, text: string) {
  return text.charAt(0).toLocaleUpperCase(LOCALE_TAGS[locale]) + text.slice(1);
}

/**
 * "hace 3 minutos" / "3 minutes ago", con la unidad más grande que entra (hasta días).
 * `seconds` es negativo para el pasado.
 */
export function formatRelative(locale: Locale, seconds: number) {
  const format = relativeFormat(locale);
  const abs = Math.abs(seconds);
  if (abs < 60) return format.format(Math.round(seconds), "second");
  if (abs < 3600) return format.format(Math.round(seconds / 60), "minute");
  if (abs < 86_400) return format.format(Math.round(seconds / 3600), "hour");
  return format.format(Math.round(seconds / 86_400), "day");
}

/** Elige la forma según `Intl.PluralRules` (one/other, que alcanza para es y en). */
export function plural(
  locale: Locale,
  count: number,
  forms: { one: string; other: string },
): string {
  const rules = memo(`p:${locale}`, () => new Intl.PluralRules(LOCALE_TAGS[locale]));
  return rules.select(count) === "one" ? forms.one : forms.other;
}
