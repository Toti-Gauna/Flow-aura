import type { ContentProvider } from "@/lib/content/types";

import type { SearchDoc } from "./types";

/**
 * Arma el índice de búsqueda en el servidor (en el sitio estático, durante el build): el
 * cliente busca sin servidor. Con TMDB son los títulos populares que trae `getTitles`.
 */
export async function buildSearchIndex(provider: ContentProvider): Promise<SearchDoc[]> {
  const page = await provider.getTitles({ pageSize: 500 });
  const titles = await Promise.all(page.items.map((item) => provider.getTitle(item.slug)));
  return page.items.map((summary, index) => {
    const title = titles[index];
    return {
      ...summary,
      people: title?.cast.map((person) => person.name) ?? [],
      audio: title?.languages.audio ?? [],
      popularity: title?.popularity ?? 0,
      comingSoon: title?.comingSoon ?? false,
    };
  });
}
