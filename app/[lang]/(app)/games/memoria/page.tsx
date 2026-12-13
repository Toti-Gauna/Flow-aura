import { MemoriaScreen, type MemoriaTitle } from "@/components/games/memoria/memoria-screen";
import { getContentProvider } from "@/lib/content";
import { loadGameTitles, MEMORIA_POOL } from "@/lib/games/titles";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Memoria",
    description: "Encontrá las parejas de pósters del catálogo en la menor cantidad de jugadas.",
  },
  en: {
    title: "Memory",
    description: "Find the catalogue poster pairs in as few moves as you can.",
  },
});

/**
 * Memoria: el servidor elige los títulos más populares y pasa solo lo que la carta muestra
 * (nombre, año, póster y paleta). El mazo se arma en el navegador.
 */
export default async function MemoriaPage() {
  const titles = await loadGameTitles(getContentProvider(await getLocale()), MEMORIA_POOL);
  const cards: MemoriaTitle[] = titles.map(({ slug, name, year, poster, palette }) => ({
    slug,
    name,
    year,
    poster,
    palette,
  }));
  return <MemoriaScreen titles={cards} />;
}
