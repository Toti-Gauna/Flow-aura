import { getContentProvider } from "@/lib/content";

/**
 * Créditos del origen del catálogo al pie de cada pantalla. TMDB exige mostrar su aviso; el
 * catálogo demo aclara que los títulos son ficticios. Además, el aviso de que esto es un
 * prototipo no oficial.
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
      <p className="mt-2 text-text-secondary/70">
        Prototipo de diseño no oficial, sin relación con Flow ni con sus dueños. Las marcas
        pertenecen a sus titulares.
      </p>
    </footer>
  );
}
