import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { WatchScreen, WatchSplash } from "@/components/player/watch-screen";
import { getContentProvider } from "@/lib/content";
import { pickSummary } from "@/lib/content/summary";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/locales";
import { getLocale } from "@/lib/i18n/server";
import { episodeOrder } from "@/lib/player/playback";

/** Igual que las fichas: cada título del catálogo tiene su player en el sitio estático. */
export async function generateStaticParams({ params }: { params: { lang: string } }) {
  const locale = isLocale(params.lang) ? params.lang : DEFAULT_LOCALE;
  const page = await getContentProvider(locale).getTitles({ pageSize: 500 });
  return page.items.map((title) => ({ slug: title.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/watch/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const title = await getContentProvider(locale).getTitle(slug);
  if (!title) return {};
  return {
    title: `${locale === "en" ? "Watch" : "Ver"} ${title.name}`,
    description: title.synopsis,
  };
}

export default function WatchPage({ params }: PageProps<"/[lang]/watch/[slug]">) {
  return (
    <Suspense fallback={<PlainSplash />}>
      <Watch params={params} />
    </Suspense>
  );
}

function PlainSplash() {
  return <div aria-hidden className="fixed inset-0 z-[70] bg-black" />;
}

async function Watch({ params }: { params: PageProps<"/[lang]/watch/[slug]">["params"] }) {
  const { slug } = await params;
  const content = getContentProvider(await getLocale());
  const title = await content.getTitle(slug);
  if (!title) notFound();
  const seasons = title.type === "series" ? await content.getSeasons(slug) : [];
  return (
    <Suspense fallback={<WatchSplash title={title} />}>
      <WatchScreen
        title={pickSummary(title)}
        streamUrl={title.streamUrl}
        episodes={episodeOrder(seasons)}
        comingSoon={title.comingSoon}
      />
    </Suspense>
  );
}
