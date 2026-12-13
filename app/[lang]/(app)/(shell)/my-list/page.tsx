import { MyList } from "@/components/library/my-list";
import { getContentProvider } from "@/lib/content";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Mi Lista" },
  en: { title: "My List" },
});

/**
 * Mi Lista es del perfil activo (en el navegador y, con servidor, en la cuenta). El catálogo viaja con la
 * página para mostrar títulos guardados antes de que se guardara su tarjeta.
 */
export default async function MyListPage() {
  const locale = await getLocale();
  const { items } = await getContentProvider(locale).getTitles({ pageSize: 500 });
  return (
    <div className="flex flex-col gap-6 px-(--page-inset) pt-6 pb-8 tv:px-0 tv:pt-0 desktop:pt-10">
      <h1 className="font-display text-headline font-semibold">
        {locale === "en" ? "My List" : "Mi Lista"}
      </h1>
      <MyList catalog={items} />
    </div>
  );
}
