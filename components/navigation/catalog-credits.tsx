import { getContentProvider } from "@/lib/content";

/**
 * Créditos del origen del catálogo al pie de cada pantalla. TMDB exige mostrar su aviso; el
 * catálogo demo aclara que los títulos son ficticios.
 */
export function CatalogCredits() {
  const { attribution } = getContentProvider();
  return (
    <footer className="px-(--page-inset) pt-12 pb-4 text-caption text-text-secondary tv:px-0">
      {attribution ? (
        <p>
          Datos e imágenes de{" "}
          <a
            href={attribution.url}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-text-primary"
          >
            {attribution.name}
          </a>
          . {attribution.notice}
        </p>
      ) : (
        <p>Catálogo de demostración: títulos, elencos y arte son ficticios.</p>
      )}
    </footer>
  );
}
