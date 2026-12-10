import type { TitleSummary, TitleType } from "@/lib/content/types";
import { dateFormat } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";

export const TYPE_LABEL: Readonly<Record<Locale, Record<TitleType, string>>> = {
  es: { movie: "Película", series: "Serie", special: "Especial" },
  en: { movie: "Movie", series: "Series", special: "Special" },
};

/** "Llega el 12 de marzo" / "Arrives March 12" a partir de "YYYY-MM-DD". */
export function releaseLabel(isoDate: string, locale: Locale): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return locale === "en" ? "Coming soon" : "Próximamente";
  const day = dateFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(date);
  return locale === "en" ? `Arrives ${day}` : `Llega el ${day}`;
}

/** Calidad más alta para el badge de la tarjeta (una sola, para no tapar el arte). */
export function topQuality(title: Pick<TitleSummary, "qualities">): string | null {
  const order = ["Dolby Vision", "HDR", "4K"] as const;
  return order.find((quality) => title.qualities.includes(quality)) ?? null;
}

/**
 * "Distrito Neón, serie, 2026" para lectores de pantalla; con insignias visibles,
 * "Distrito Neón, Nuevo, HDR, serie, 2026".
 */
export function cardLabel(
  title: Pick<TitleSummary, "name" | "type" | "year">,
  locale: Locale,
  badges: readonly string[] = [],
): string {
  return [title.name, ...badges, TYPE_LABEL[locale][title.type].toLowerCase(), title.year].join(
    ", ",
  );
}
