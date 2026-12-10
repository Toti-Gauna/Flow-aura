import { Suspense } from "react";

import type { GenreTile } from "@/components/search/genre-explorer";
import { MegaSearch } from "@/components/search/mega-search";
import { getContentProvider } from "@/lib/content";
import { languageName } from "@/lib/content/languages";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";
import { buildSearchIndex } from "@/lib/search/build";

export const generateMetadata = localizedMetadata({
  es: { title: "Buscar" },
  en: { title: "Search" },
});

/**
 * El índice se arma en el servidor (en el sitio estático, en el build) y viaja con la página:
 * la búsqueda corre entera en el navegador.
 */
export default async function SearchPage() {
  const locale = await getLocale();
  const content = getContentProvider(locale);
  const [docs, genres] = await Promise.all([buildSearchIndex(content), content.getGenres()]);

  const byPopularity = [...docs].sort((a, b) => b.popularity - a.popularity);
  const tiles: GenreTile[] = genres.flatMap((genre) => {
    const titles = byPopularity.filter((doc) => doc.genres.includes(genre.id));
    const top = titles[0];
    if (!top) return [];
    return [
      {
        id: genre.id,
        name: genre.name,
        image: top.images.backdrop,
        palette: top.palette,
        count: titles.length,
      },
    ];
  });

  const audioCounts = new Map<string, number>();
  for (const doc of docs) {
    for (const code of doc.audio) audioCounts.set(code, (audioCounts.get(code) ?? 0) + 1);
  }
  const languages = [...audioCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([code]) => ({ code, name: languageName(code, locale) }));
  const decades = [...new Set(docs.map((doc) => Math.floor(doc.year / 10) * 10))].sort(
    (a, b) => b - a,
  );

  return (
    <Suspense fallback={<SearchSkeleton />}>
      <MegaSearch
        docs={docs}
        genres={tiles}
        options={{
          genres: tiles.map(({ id, name }) => ({ id, name })),
          languages,
          decades,
        }}
      />
    </Suspense>
  );
}

/** Mientras el navegador lee la URL (el sitio estático no la conoce en el build). */
function SearchSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6 px-(--page-inset) pt-4 tv:px-0 desktop:pt-10">
      <div className="mx-auto h-14 w-full max-w-3xl animate-pulse rounded-full bg-surface-2" />
      <div className="h-9 w-2/3 animate-pulse rounded-full bg-surface-2" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 desktop:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="aspect-[16/10] animate-pulse rounded-xl bg-surface-2" />
        ))}
      </div>
    </div>
  );
}
