import { KidsHome, type KidsShelf, type KidsTitle } from "@/components/kids/kids-home";
import { getContentProvider } from "@/lib/content";
import { pickSummary } from "@/lib/content/summary";
import { defineCopy } from "@/lib/i18n/copy";
import { plural } from "@/lib/i18n/format";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Kids" },
  en: { title: "Kids" },
});

const SHELVES = defineCopy<readonly KidsShelf[]>({
  es: [
    { id: "kids-favorites", title: "Los favoritos de Auri", genre: null },
    { id: "kids-animation", title: "Dibujitos", genre: "animacion" },
    { id: "kids-adventure", title: "Aventuras", genre: "aventura" },
    { id: "kids-family", title: "En familia", genre: "familia" },
    { id: "kids-comedy", title: "Para reírse", genre: "comedia" },
    { id: "kids-music", title: "Música y baile", genre: "musica" },
    { id: "kids-fantasy", title: "Mundos mágicos", genre: "fantasia" },
  ],
  en: [
    { id: "kids-favorites", title: "Auri's favorites", genre: null },
    { id: "kids-animation", title: "Cartoons", genre: "animacion" },
    { id: "kids-adventure", title: "Adventures", genre: "aventura" },
    { id: "kids-family", title: "Family time", genre: "familia" },
    { id: "kids-comedy", title: "Laugh out loud", genre: "comedia" },
    { id: "kids-music", title: "Music and dance", genre: "musica" },
    { id: "kids-fantasy", title: "Magical worlds", genre: "fantasia" },
  ],
});

/**
 * Kids arma en el servidor todo lo que podría mostrar (infantiles y familiares hasta +13);
 * el control parental decide en el navegador qué se ve.
 */
export default async function KidsPage() {
  const locale = await getLocale();
  const content = getContentProvider(locale);
  const { items } = await content.getTitles({ pageSize: 500, sort: "popularity" });
  const pool = items.filter(
    (title) => title.isKids || title.maturity === "ATP" || title.maturity === "+13",
  );
  const full = await Promise.all(pool.map((title) => content.getTitle(title.slug)));
  const titles: KidsTitle[] = full.flatMap((title) => {
    if (!title || title.comingSoon) return [];
    const runtime = title.durationMinutes
      ? `${title.durationMinutes} min`
      : `${title.seasonCount} ${plural(locale, title.seasonCount, locale === "en" ? { one: "season", other: "seasons" } : { one: "temporada", other: "temporadas" })}`;
    return [{ ...pickSummary(title), synopsis: title.synopsis, runtime }];
  });
  return <KidsHome titles={titles} shelves={SHELVES[locale]} />;
}
