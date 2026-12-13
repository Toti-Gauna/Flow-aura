import { TriviaScreen } from "@/components/games/trivia/trivia-screen";
import { getContentProvider } from "@/lib/content";
import { loadGenreNames, loadTriviaTitles, TRIVIA_POOL } from "@/lib/games/titles";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: {
    title: "Trivia",
    description: "Diez preguntas sobre el catálogo, contra el reloj.",
  },
  en: {
    title: "Trivia",
    description: "Ten questions about the catalogue, against the clock.",
  },
});

/**
 * Trivia: el servidor pasa los títulos más populares con lo que las preguntas usan (nombre,
 * año, tipo, géneros, sinopsis y paleta) y los nombres de los géneros. Las preguntas se
 * arman en el navegador, al empezar cada partida.
 */
export default async function TriviaPage() {
  const content = getContentProvider(await getLocale());
  const [titles, genres] = await Promise.all([
    loadTriviaTitles(content, TRIVIA_POOL),
    loadGenreNames(content),
  ]);
  return (
    <TriviaScreen
      titles={titles.map(({ slug, name, year, type, genres: ids, synopsis, palette }) => ({
        slug,
        name,
        year,
        type,
        genres: ids,
        synopsis,
        palette,
      }))}
      genres={genres}
    />
  );
}
