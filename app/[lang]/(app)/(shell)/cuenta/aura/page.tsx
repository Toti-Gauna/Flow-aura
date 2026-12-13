import { AuraHub } from "@/components/gamification/aura-hub";
import { ALBUM_SIZE } from "@/lib/collectibles";
import { getContentProvider } from "@/lib/content";
import type { DemoTitle } from "@/lib/gamification/demo";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Tu Aura" },
  en: { title: "Your Aura" },
});

/**
 * Tu Aura (`/cuenta/aura`, en el área del usuario): nivel, racha, misiones, pase de temporada, logros, álbum de cartas y
 * ranking de la casa del perfil activo. Los datos viven en el navegador (y en la cuenta): el
 * servidor solo pasa los títulos del álbum y del historial demo.
 */
export default async function MyAuraPage() {
  const { items } = await getContentProvider(await getLocale()).getTitles({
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
