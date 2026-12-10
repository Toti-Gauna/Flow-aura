import type { Locale } from "./locales";

/**
 * Textos de una pantalla en cada idioma, junto al componente que los usa. TypeScript exige
 * que el inglés tenga exactamente la misma forma que el español (mismas claves y, si un texto
 * es una función, los mismos parámetros).
 */
export type Copy<T> = Readonly<Record<Locale, T>>;

export function defineCopy<T>(copy: { es: T; en: NoInfer<T> }): Copy<T> {
  return copy;
}

/** Elige un texto suelto por idioma sin armar un catálogo. */
export function pick<T>(locale: Locale, values: { es: T; en: NoInfer<T> }): T {
  return values[locale];
}
