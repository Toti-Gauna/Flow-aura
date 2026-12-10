import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageAura } from "@/components/aura";
import { BackButton } from "@/components/media/back-button";
import { GenreNamesProvider } from "@/components/media/catalog-context";
import { PreviewProvider } from "@/components/media/preview";
import { TitleGrid } from "@/components/media/title-grid";
import { auraGlow } from "@/lib/aura";
import { getContentProvider } from "@/lib/content";
import { isCollectionRail } from "@/lib/home";
import { plural } from "@/lib/i18n/format";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/lib/i18n/locales";
import { getLocale } from "@/lib/i18n/server";

async function collectionRails(locale: Locale) {
  const rails = await getContentProvider(locale).getHomeRails();
  return rails.filter(isCollectionRail);
}

/** Las colecciones de la Home se generan en el build (también en el sitio estático). */
export async function generateStaticParams({ params }: { params: { lang: string } }) {
  const locale = isLocale(params.lang) ? params.lang : DEFAULT_LOCALE;
  return (await collectionRails(locale)).map((rail) => ({ id: rail.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/collection/[id]">): Promise<Metadata> {
  const { id } = await params;
  const rail = (await collectionRails(await getLocale())).find((item) => item.id === id);
  return rail ? { title: rail.title } : {};
}

export default function CollectionPage({ params }: PageProps<"/[lang]/collection/[id]">) {
  return (
    <Suspense fallback={<div aria-hidden className="min-h-[60dvh]" />}>
      <Collection params={params} />
    </Suspense>
  );
}

async function Collection({ params }: { params: PageProps<"/[lang]/collection/[id]">["params"] }) {
  const { id } = await params;
  const locale = await getLocale();
  const [rails, genres] = await Promise.all([
    collectionRails(locale),
    getContentProvider(locale).getGenres(),
  ]);
  const rail = rails.find((item) => item.id === id);
  if (!rail) notFound();
  const palette = rail.items[0]?.palette;

  return (
    <GenreNamesProvider genres={Object.fromEntries(genres.map((g) => [g.id, g.name]))}>
      <PreviewProvider>
        {palette && <PageAura palette={palette} />}
        <div className="flex flex-col gap-8 pb-12">
          <header
            style={palette ? { backgroundImage: auraGlow(palette, 0.35) } : undefined}
            className="flex flex-col gap-3 px-(--page-inset) pt-6 pb-2 tv:px-0"
          >
            <p className="text-caption tracking-widest text-aura-1 uppercase">
              {locale === "en" ? "Collection" : "Colección"}
            </p>
            <h1 className="font-display text-headline text-balance text-text-primary">
              {rail.title}
            </h1>
            <p className="text-body text-text-secondary">
              {rail.items.length}{" "}
              {plural(
                locale,
                rail.items.length,
                locale === "en"
                  ? { one: "title", other: "titles" }
                  : { one: "título", other: "títulos" },
              )}
            </p>
            <div className="pt-2">
              <BackButton />
            </div>
          </header>
          <TitleGrid id={`collection-${rail.id}`} items={rail.items} />
        </div>
      </PreviewProvider>
    </GenreNamesProvider>
  );
}
