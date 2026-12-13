import { AuraLogo } from "@/components/brand/aura-logo";
import { LanguageSwitch } from "@/components/i18n/language-switch";
import { getContentProvider } from "@/lib/content";
import { getLocale } from "@/lib/i18n/server";

/**
 * Créditos del origen del catálogo al pie de cada pantalla. TMDB exige mostrar su aviso; el
 * catálogo demo aclara que los títulos son ficticios. Además, el aviso de que esto es un
 * prototipo no oficial.
 */
export async function CatalogCredits() {
  const locale = await getLocale();
  const { attribution } = getContentProvider(locale);
  const en = locale === "en";
  return (
    <footer className="mx-(--page-inset) mt-16 flex flex-col gap-2 border-t border-white/8 pt-8 pb-4 text-caption text-text-secondary tv:mx-0">
      <AuraLogo
        title=""
        tone="solid"
        className="mb-2 h-5 w-auto self-start text-text-secondary/70"
      />
      {attribution ? (
        <p>
          {en ? "Data and images from" : "Datos e imágenes de"}{" "}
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
        <p>
          {en
            ? "Demo catalog: titles, casts and artwork are fictional."
            : "Catálogo de demostración: títulos, elencos y arte son ficticios."}
        </p>
      )}
      <p className="text-text-secondary" lang="es">
        Prototipo de diseño no oficial, sin relación con Flow ni con sus dueños. Las marcas
        pertenecen a sus titulares.
      </p>
      {en ? (
        <p className="text-text-secondary">
          Unofficial design prototype, not affiliated with Flow or its owners. Trademarks belong to
          their respective holders.
        </p>
      ) : null}
      <LanguageSwitch className="mt-3" focusKey="footer:language" />
    </footer>
  );
}
