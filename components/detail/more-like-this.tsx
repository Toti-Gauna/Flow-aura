import { TitleRail } from "@/components/media/title-rail";
import type { TitleSummary } from "@/lib/content/types";

/** "Más títulos como este": mismos géneros y tono, con las tarjetas y previews de la Home. */
export function MoreLikeThis({ items }: { items: readonly TitleSummary[] }) {
  if (items.length === 0) return null;
  return <TitleRail id="similar" title="Más títulos como este" items={items} />;
}
