import { capitalize, formatList } from "@/lib/i18n/format";
import { DEFAULT_LOCALE, LOCALE_TAGS, type Locale } from "@/lib/i18n/locales";

const displayNames = new Map<Locale, Intl.DisplayNames>();

/** "en" → "Inglés" / "English". Si el código no se conoce, queda el código. */
export function languageName(code: string, locale: Locale = DEFAULT_LOCALE): string {
  let names = displayNames.get(locale);
  if (!names) {
    names = new Intl.DisplayNames([LOCALE_TAGS[locale], locale], { type: "language" });
    displayNames.set(locale, names);
  }
  return capitalize(locale, names.of(code) ?? code);
}

/** Lista legible: "Español, Inglés y Portugués" / "Spanish, English, and Portuguese". */
export function languageList(codes: readonly string[], locale: Locale = DEFAULT_LOCALE): string {
  return formatList(
    locale,
    codes.map((code) => languageName(code, locale)),
  );
}
