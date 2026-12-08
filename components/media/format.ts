import type { TitleSummary, TitleType } from "@/lib/content/types";

export const TYPE_LABEL: Record<TitleType, string> = {
  movie: "Película",
  series: "Serie",
  special: "Especial",
};

const releaseFormat = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** "Llega el 12 de marzo" a partir de "YYYY-MM-DD". */
export function releaseLabel(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "Próximamente";
  return `Llega el ${releaseFormat.format(date)}`;
}

/** Calidad más alta para el badge de la tarjeta (una sola, para no tapar el arte). */
export function topQuality(title: Pick<TitleSummary, "qualities">): string | null {
  const order = ["Dolby Vision", "HDR", "4K"] as const;
  return order.find((quality) => title.qualities.includes(quality)) ?? null;
}

/** "Distrito Neón, serie, 2026" para lectores de pantalla. */
export function cardLabel(title: Pick<TitleSummary, "name" | "type" | "year">): string {
  return `${title.name}, ${TYPE_LABEL[title.type].toLowerCase()}, ${title.year}`;
}
