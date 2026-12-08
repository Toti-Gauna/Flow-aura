import type { TitleSummary } from "@/lib/content/types";

/** Lo que muestra una preview (popover en desktop, sheet en mobile, banda en TV). */
export interface PreviewItem {
  title: TitleSummary;
  href: string;
  /** Línea extra: "T2 · E5 · Faltan 23 min", "Llega el 12 de marzo". */
  note?: string;
  /** Próximo estreno: la acción es "Recordarme" en vez de "Mi Lista". */
  upcoming?: boolean;
}
