import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageAura } from "@/components/aura";
import { About } from "@/components/detail/about";
import { detailAction } from "@/components/detail/action-style";
import { EpisodeList } from "@/components/detail/episode-list";
import { MoreLikeThis } from "@/components/detail/more-like-this";
import { Reactions } from "@/components/detail/reactions";
import { Synopsis } from "@/components/detail/synopsis";
import { TrailerButton } from "@/components/detail/trailer-button";
import { BackButton } from "@/components/media/back-button";
import { releaseLabel } from "@/components/media/format";
import { MyListButton, ReminderButton } from "@/components/media/library-actions";
import { PartyButton } from "@/components/party/party-button";
import { PlayButton } from "@/components/player/play-button";
import { buttonVariants } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { auraGlow, auraStyle } from "@/lib/aura";
import { getContentProvider } from "@/lib/content";
import { genreName } from "@/lib/content/mock/genres";
import { pickSummary } from "@/lib/content/summary";
import { relatedAchievements } from "@/lib/gamification/related";
import { defineCopy } from "@/lib/i18n/copy";
import { plural } from "@/lib/i18n/format";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/locales";
import { getLocale } from "@/lib/i18n/server";
import { getDemoActivity } from "@/lib/library/demo";
import {
  episodeLabel,
  formatRemaining,
  remainingMinutes,
  watchProgress,
} from "@/lib/library/types";
import { cn } from "@/lib/utils/cn";

/** Las fichas del catálogo se generan en el build (también en el sitio estático). */
export async function generateStaticParams({ params }: { params: { lang: string } }) {
  const locale = isLocale(params.lang) ? params.lang : DEFAULT_LOCALE;
  const page = await getContentProvider(locale).getTitles({ pageSize: 500 });
  return page.items.map((title) => ({ slug: title.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/title/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const title = await getContentProvider(await getLocale()).getTitle(slug);
  return title ? { title: title.name, description: title.synopsis } : {};
}

const copy = defineCopy({
  es: {
    seasons: { one: "temporada", other: "temporadas" },
    comingSoon: "Próximamente",
    new: "Nuevo",
    maturity: (rating: string) => `Clasificación ${rating}`,
    progress: (name: string) => `Progreso de ${name}`,
  },
  en: {
    seasons: { one: "season", other: "seasons" },
    comingSoon: "Coming soon",
    new: "New",
    maturity: (rating: string) => `Rated ${rating}`,
    progress: (name: string) => `${name} progress`,
  },
});

/** La ficha lee la URL dentro de Suspense: la navegación muestra el esqueleto al instante. */
export default function TitlePage({ params }: PageProps<"/[lang]/title/[slug]">) {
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
      className="flex min-h-[64dvh] flex-col justify-end gap-5 px-(--rail-inset) pb-8"
    >
      <div className="h-14 w-2/3 max-w-xl animate-pulse rounded-lg bg-surface-2" />
      <div className="h-5 w-72 animate-pulse rounded-md bg-surface-2" />
      <div className="h-16 w-full max-w-2xl animate-pulse rounded-lg bg-surface-2" />
      <div className="flex gap-3">
        <div className="h-12 w-40 animate-pulse rounded-full bg-surface-2" />
        <div className="size-12 animate-pulse rounded-full bg-surface-2" />
        <div className="size-12 animate-pulse rounded-full bg-surface-2" />
      </div>
    </div>
  );
}

async function TitleDetail({ params }: { params: PageProps<"/[lang]/title/[slug]">["params"] }) {
  const { slug } = await params;
  const locale = await getLocale();
  const t = copy[locale];
  const content = getContentProvider(locale);
  const [title, similar, activity] = await Promise.all([
    content.getTitle(slug),
    content.getSimilar(slug, 16),
    getDemoActivity(content),
  ]);
  if (!title) notFound();
  const seasons =
    title.type === "series"
      ? (await content.getSeasons(slug)).filter((season) => season.episodes.length > 0)
      : [];

  const watching = activity.find((entry) => entry.title.slug === slug) ?? null;
  const playable =
    !title.comingSoon &&
    (title.streamUrl !== null ||
      seasons.some((season) => season.episodes.some((episode) => episode.streamUrl)));
  const runtime = title.durationMinutes
    ? `${title.durationMinutes} min`
    : `${title.seasonCount} ${plural(locale, title.seasonCount, t.seasons)}`;
  const genres = title.genres.map((genre) => genreName(genre, locale)).join(", ");
  const eyebrow = title.comingSoon
    ? `${t.comingSoon} · ${releaseLabel(title.releaseDate, locale)}`
    : title.isNew
      ? t.new
      : null;
  const dot = (
    <span aria-hidden className="text-text-secondary">
      ·
    </span>
  );
  const secondary = cn(buttonVariants({ variant: "secondary" }), detailAction);

  return (
    <article style={auraStyle(title.palette)} className="flex flex-col gap-14 pb-8 tv:gap-16">
      <PageAura palette={title.palette} />
      <header
        data-focus-row
        className="relative isolate -mt-[max(env(safe-area-inset-top),1rem)] flex min-h-[62dvh] flex-col justify-end gap-4 px-(--rail-inset) pt-32 tv:mt-0 tv:min-h-[64dvh] tv:gap-5 tv:pt-24 desktop:-mt-20 desktop:min-h-[68dvh] desktop:gap-5 desktop:pt-40"
      >
        <div
          aria-hidden
          className="absolute inset-0 -z-10 overflow-hidden tv:[mask-image:linear-gradient(to_right,transparent,black_26%,black_80%,transparent),linear-gradient(to_bottom,transparent,black_30%)] tv:[mask-composite:intersect]"
        >
          <Image
            src={title.images.backdrop}
            alt=""
            fill
            preload
            sizes="100vw"
            className="origin-[70%_30%] [mask-image:linear-gradient(to_bottom,black_45%,transparent)] object-cover opacity-85 motion-safe:animate-hero-drift"
          />
          {/* Dos capas: el glow del aura (inline) pisaría el degradé si fueran una sola. */}
          <div
            className="absolute inset-0 mix-blend-screen"
            style={{ backgroundImage: auraGlow(title.palette, 0.35) }}
          />
          <div className="absolute inset-0 scrim-canvas" />
        </div>
        <BackButton
          variant="icon"
          initialFocus={!playable && !title.trailerUrl}
          className="absolute top-[max(env(safe-area-inset-top),1rem)] left-(--rail-inset) tv:top-0 desktop:top-24"
        />
        <div className="flex max-w-3xl flex-col gap-3 motion-safe:animate-fade-up tv:gap-4">
          {eyebrow && <p className="eyebrow text-aura-1">{eyebrow}</p>}
          <h1 className="font-display text-display font-semibold text-balance">
            {title.images.logo ? (
              <Image
                src={title.images.logo}
                alt={title.name}
                width={480}
                height={160}
                className="h-auto max-h-40 w-auto max-w-[min(32rem,80vw)] object-contain object-left"
              />
            ) : (
              title.name
            )}
          </h1>
          <ul className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-body font-medium text-text-primary/85">
            <li>{title.year}</li>
            <li className="flex items-center gap-2.5">
              {dot}
              <span className="sr-only">{t.maturity(title.maturity)}</span>
              <span
                aria-hidden
                className="inline-flex rounded-sm px-1.5 text-caption leading-5 font-semibold inset-ring inset-ring-white/40"
              >
                {title.maturity}
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              {dot}
              {runtime}
            </li>
            <li className="flex basis-full items-center gap-2.5 text-text-secondary tv:basis-auto desktop:basis-auto">
              <span className="hidden tv:contents desktop:contents">{dot}</span>
              {genres}
            </li>
          </ul>
        </div>
        <Synopsis text={title.synopsis} className="max-w-2xl" />
        {watching && (
          <div className="flex max-w-sm flex-col gap-2">
            <p className="text-caption text-text-secondary">
              {watching.episode && (
                <span className="text-text-primary">
                  {episodeLabel(watching.episode, locale)} · {watching.episode.name}
                  {" · "}
                </span>
              )}
              {formatRemaining(remainingMinutes(watching), locale)}
            </p>
            <ProgressBar
              value={watchProgress(watching) * 100}
              label={t.progress(title.name)}
              size="thin"
            />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 tv:gap-4 desktop:gap-3">
          {playable && (
            <PlayButton
              title={title}
              demo={watching}
              focusKey="detail:play"
              initialFocus
              className="w-full tv:w-auto tv:px-8 desktop:w-auto desktop:px-8"
            />
          )}
          {title.trailerUrl && !playable && (
            <TrailerButton
              url={title.trailerUrl}
              name={title.name}
              slug={title.slug}
              className="w-full tv:w-auto desktop:w-auto"
            />
          )}
          {title.comingSoon && (
            <ReminderButton
              slug={title.slug}
              name={title.name}
              release={releaseLabel(title.releaseDate, locale)}
              focusKey="detail:reminder"
              className="min-h-12 px-6 text-body"
            />
          )}
          <MyListButton
            title={pickSummary(title)}
            focusKey="detail:my-list"
            variant="label"
            className={detailAction}
          />
          {playable && (
            <PartyButton
              title={title}
              demo={watching}
              focusKey="detail:party"
              className={detailAction}
            />
          )}
          {title.trailerUrl && playable && (
            <TrailerButton
              url={title.trailerUrl}
              name={title.name}
              slug={title.slug}
              variant="secondary"
              initialFocus={false}
              className={secondary}
            />
          )}
          <span aria-hidden className="mx-1 h-6 w-px bg-white/16 tv:mx-2" />
          <Reactions slug={title.slug} name={title.name} compact />
        </div>
      </header>
      {seasons.length > 0 && (
        <EpisodeList
          slug={title.slug}
          seasons={seasons}
          watching={watching}
          backdrop={title.images.backdrop}
          palette={title.palette}
        />
      )}
      <MoreLikeThis items={similar} locale={locale} />
      <About title={title} achievements={relatedAchievements(title)} locale={locale} />
    </article>
  );
}
