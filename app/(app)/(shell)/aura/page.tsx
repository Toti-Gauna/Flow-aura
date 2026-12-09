import type { Metadata } from "next";

import { AuraHub } from "@/components/gamification/aura-hub";
import { ALBUM_SIZE } from "@/lib/collectibles";
import { getContentProvider } from "@/lib/content";
import type { DemoTitle } from "@/lib/gamification/demo";

export const metadata: Metadata = { title: "Tu Aura" };

/**
 * Tu Aura (el Aura Hub): nivel, racha, misiones, pase de temporada, logros, álbum de cartas y
 * ranking de la casa del perfil activo. Los datos viven en el navegador (y en la cuenta): el
 * servidor solo pasa los títulos del álbum y del historial demo.
 */
export default async function AuraPage() {
  const { items } = await getContentProvider().getTitles({
    sort: "popularity",
    pageSize: ALBUM_SIZE,
  });
  const demoTitles: DemoTitle[] = items.slice(0, 16).map((title) => ({
    slug: title.slug,
    name: title.name,
    type: title.type,
    genres: title.genres,
  }));
  return <AuraHub albumTitles={items} demoTitles={demoTitles} />;
}
