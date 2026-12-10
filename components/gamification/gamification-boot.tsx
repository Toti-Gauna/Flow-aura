import { getContentProvider } from "@/lib/content";
import type { DemoTitle } from "@/lib/gamification/demo";
import { getLocale } from "@/lib/i18n/server";

import { GamificationRoot } from "./gamification-root";

/** Cuántos títulos usa el historial de los perfiles demo. */
const DEMO_TITLES = 16;

/**
 * Arranque de la gamificación: pasa al navegador los títulos del historial demo (los más
 * vistos del catálogo) y registra la visita del día.
 */
export async function GamificationBoot() {
  const { items } = await getContentProvider(await getLocale()).getTitles({
    sort: "popularity",
    pageSize: DEMO_TITLES,
  });
  const titles: DemoTitle[] = items.map((title) => ({
    slug: title.slug,
    name: title.name,
    type: title.type,
    genres: title.genres,
  }));
  return <GamificationRoot titles={titles} />;
}
