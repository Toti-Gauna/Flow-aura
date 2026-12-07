import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackButton } from "@/components/media/back-button";
import { CatalogRails } from "@/components/media/catalog-rails";
import { Badge } from "@/components/ui/badge";
import { auraGlow, auraStyle } from "@/lib/aura";
import { getContentProvider } from "@/lib/content";
import { genreName } from "@/lib/content/mock/genres";

/** Las fichas del catálogo se generan en el build (también en el sitio estático). */
export async function generateStaticParams() {
  const page = await getContentProvider().getTitles({ pageSize: 500 });
  return page.items.map((title) => ({ slug: title.slug }));
}

export async function generateMetadata({ params }: PageProps<"/title/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const title = await getContentProvider().getTitle(slug);
  return title ? { title: title.name, description: title.synopsis } : {};
}

/** La ficha lee la URL dentro de Suspense: la navegación muestra el esqueleto al instante. */
export default function TitlePage({ params }: PageProps<"/title/[slug]">) {
  return (
    <Suspense fallback={<TitleSkeleton />}>
      <TitleDetail params={params} />
    </Suspense>
  );
}

function TitleSkeleton() {
  return (
    <div
      aria-hidden
      className="flex min-h-[60dvh] flex-col justify-end gap-5 px-(--rail-inset) pb-8"
    >
      <div className="h-6 w-48 animate-pulse rounded-md bg-surface-2" />
      <div className="h-14 w-2/3 max-w-xl animate-pulse rounded-lg bg-surface-2" />
      <div className="h-5 w-80 animate-pulse rounded-md bg-surface-2" />
      <div className="h-20 w-full max-w-2xl animate-pulse rounded-lg bg-surface-2" />
    </div>
  );
}

async function TitleDetail({ params }: { params: PageProps<"/title/[slug]">["params"] }) {
  const { slug } = await params;
  const content = getContentProvider();
  const [title, similar] = await Promise.all([
    content.getTitle(slug),
    content.getSimilar(slug, 16),
  ]);
  if (!title) notFound();

  const runtime = title.durationMinutes
    ? `${title.durationMinutes} min`
    : `${title.seasonCount} ${title.seasonCount === 1 ? "temporada" : "temporadas"}`;

  return (
    <article style={auraStyle(title.palette)} className="flex flex-col gap-10 pb-8">
      <header
        data-focus-row
        className="relative isolate flex min-h-[60dvh] flex-col justify-end gap-5 overflow-hidden px-(--rail-inset) pt-24 pb-8 tv:min-h-[62dvh] tv:pt-8"
      >
        <div aria-hidden className="absolute inset-0 -z-10">
          <Image
            src={title.images.backdrop}
            alt=""
            fill
            priority
            sizes="100vw"
            className="[mask-image:linear-gradient(to_bottom,black_40%,transparent)] object-cover opacity-80"
          />
          <div
            className="absolute inset-0 bg-linear-to-r from-bg via-bg/70 to-transparent"
            style={{ backgroundImage: auraGlow(title.palette, 0.35) }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {title.isNew && <Badge variant="new">Nuevo</Badge>}
          {title.qualities.map((quality) => (
            <Badge key={quality} variant="quality">
              {quality}
            </Badge>
          ))}
          <Badge variant="neutral">{title.maturity}</Badge>
        </div>
        <h1 className="max-w-3xl font-display text-display font-semibold text-balance">
          {title.name}
        </h1>
        {title.tagline && <p className="text-lead text-aura-1">{title.tagline}</p>}
        <p className="text-body text-text-secondary">
          {[String(title.year), ...title.genres.map(genreName), runtime].join(" · ")}
        </p>
        <p className="max-w-2xl text-body text-text-primary">{title.synopsis}</p>
        <div className="flex gap-3">
          <BackButton />
        </div>
      </header>
      {similar.length > 0 && (
        <CatalogRails
          rails={[
            { id: "similar", kind: "collection", title: "Más títulos como este", items: similar },
          ]}
          autoFocusFirst={false}
        />
      )}
    </article>
  );
}
