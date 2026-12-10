import { TitleRail } from "@/components/media/title-rail";
import type { TitleSummary } from "@/lib/content/types";
import type { Locale } from "@/lib/i18n/locales";

/** "Más títulos como este": mismos géneros y tono, con las tarjetas y previews de la Home. */
export function MoreLikeThis({
  items,
  locale,
}: {
  items: readonly TitleSummary[];
  locale: Locale;
}) {
  if (items.length === 0) return null;
  const title = locale === "en" ? "More like this" : "Más títulos como este";
  return <TitleRail id="similar" title={title} items={items} />;
}
