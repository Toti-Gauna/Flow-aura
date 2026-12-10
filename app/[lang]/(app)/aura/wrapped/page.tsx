import { AuraWrapped, type WrappedPoster } from "@/components/gamification/wrapped/aura-wrapped";
import { getContentProvider } from "@/lib/content";
import type { DemoTitle } from "@/lib/gamification/demo";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Tu año en Aura" },
  en: { title: "Your year in Aura" },
});

/**
 * El Wrapped del perfil activo. Los datos del año viven en el navegador: el servidor pasa los
 * pósters del catálogo, los nombres de los géneros y los títulos del ejemplo.
 */
export default async function WrappedPage() {
  const content = getContentProvider(await getLocale());
  const [page, genres] = await Promise.all([
    content.getTitles({ sort: "popularity", pageSize: 500 }),
    content.getGenres(),
  ]);
  const posters: Record<string, WrappedPoster> = {};
  for (const title of page.items) {
    posters[title.slug] = { poster: title.images.poster, color: title.palette[0] };
  }
  const sampleTitles: DemoTitle[] = page.items.slice(0, 16).map((title) => ({
    slug: title.slug,
    name: title.name,
    type: title.type,
    genres: title.genres,
  }));
  return (
    <AuraWrapped
      posters={posters}
      genreNames={Object.fromEntries(genres.map((genre) => [genre.id, genre.name]))}
      sampleTitles={sampleTitles}
    />
  );
}
