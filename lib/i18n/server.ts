import type { Metadata } from "next";
import { lang } from "next/root-params";

import { DEFAULT_LOCALE, isLocale, type Locale } from "./locales";

/** Idioma de la ruta actual, para Server Components (sale del segmento `[lang]`). */
export async function getLocale(): Promise<Locale> {
  const value = await lang();
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/**
 * `generateMetadata` de una página con títulos fijos por idioma:
 * `export const generateMetadata = localizedMetadata({ es: {...}, en: {...} })`.
 */
export function localizedMetadata(copy: { es: Metadata; en: Metadata }) {
  return async function generateMetadata(): Promise<Metadata> {
    return copy[await getLocale()];
  };
}
