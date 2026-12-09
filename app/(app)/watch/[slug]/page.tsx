import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { WatchScreen, WatchSplash } from "@/components/player/watch-screen";
import { getContentProvider } from "@/lib/content";
import { pickSummary } from "@/lib/content/summary";
import { episodeOrder } from "@/lib/player/playback";

/** Igual que las fichas: cada título del catálogo tiene su player en el sitio estático. */
export async function generateStaticParams() {
  const page = await getContentProvider().getTitles({ pageSize: 500 });
  return page.items.map((title) => ({ slug: title.slug }));
}

export async function generateMetadata({ params }: PageProps<"/watch/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const title = await getContentProvider().getTitle(slug);
  return title ? { title: `Ver ${title.name}`, description: title.synopsis } : {};
}

export default function WatchPage({ params }: PageProps<"/watch/[slug]">) {
  return (
    <Suspense fallback={<PlainSplash />}>
      <Watch params={params} />
    </Suspense>
  );
}

function PlainSplash() {
  return <div aria-hidden className="fixed inset-0 z-[70] bg-black" />;
}

async function Watch({ params }: { params: PageProps<"/watch/[slug]">["params"] }) {
  const { slug } = await params;
  const content = getContentProvider();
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
