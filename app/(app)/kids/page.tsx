import type { Metadata } from "next";

import { KidsHome, type KidsShelf, type KidsTitle } from "@/components/kids/kids-home";
import { getContentProvider } from "@/lib/content";
import { pickSummary } from "@/lib/content/summary";

export const metadata: Metadata = { title: "Kids" };

const SHELVES: readonly KidsShelf[] = [
  { id: "kids-favorites", title: "Los favoritos de Auri", genre: null },
  { id: "kids-animation", title: "Dibujitos", genre: "animacion" },
  { id: "kids-adventure", title: "Aventuras", genre: "aventura" },
  { id: "kids-family", title: "En familia", genre: "familia" },
  { id: "kids-comedy", title: "Para reírse", genre: "comedia" },
  { id: "kids-music", title: "Música y baile", genre: "musica" },
  { id: "kids-fantasy", title: "Mundos mágicos", genre: "fantasia" },
];

/**
 * Kids arma en el servidor todo lo que podría mostrar (infantiles y familiares hasta +13);
 * el control parental decide en el navegador qué se ve.
 */
export default async function KidsPage() {
  const content = getContentProvider();
  const { items } = await content.getTitles({ pageSize: 500, sort: "popularity" });
  const pool = items.filter(
    (title) => title.isKids || title.maturity === "ATP" || title.maturity === "+13",
  );
  const full = await Promise.all(pool.map((title) => content.getTitle(title.slug)));
  const titles: KidsTitle[] = full.flatMap((title) => {
    if (!title || title.comingSoon) return [];
    const runtime = title.durationMinutes
      ? `${title.durationMinutes} min`
      : `${title.seasonCount} ${title.seasonCount === 1 ? "temporada" : "temporadas"}`;
    return [{ ...pickSummary(title), synopsis: title.synopsis, runtime }];
  });
  return <KidsHome titles={titles} shelves={SHELVES} />;
}
