import type { Metadata } from "next";

import { CardAlbum } from "@/components/collectibles/card-album";
import { ALBUM_SIZE, buildAlbum } from "@/lib/collectibles";
import { getContentProvider } from "@/lib/content";

export const metadata: Metadata = { title: "Aura" };

/**
 * Tu Aura. Por ahora, el álbum de cartas coleccionables de la temporada (fase 8); niveles,
 * misiones y el pase de temporada llegan con la gamificación (fase 10).
 */
export default async function AuraPage() {
  const { items } = await getContentProvider().getTitles({
    sort: "popularity",
    pageSize: ALBUM_SIZE,
  });
  const cards = buildAlbum(items);
  return (
    <div className="flex flex-col gap-8 px-(--page-inset) pt-6 pb-10 tv:px-0 tv:pt-0 desktop:pt-10">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-display font-semibold">Tu Aura</h1>
        <p className="max-w-2xl text-lead text-text-secondary">
          Juntá las cartas de lo más visto de la temporada. Niveles, misiones y el pase de temporada
          llegan muy pronto.
        </p>
      </div>
      <CardAlbum cards={cards} />
    </div>
  );
}
