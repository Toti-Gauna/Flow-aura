import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageAura } from "@/components/aura";
import { CastRail } from "@/components/detail/cast-rail";
import { EpisodeList } from "@/components/detail/episode-list";
import { MoreLikeThis } from "@/components/detail/more-like-this";
import { Reactions } from "@/components/detail/reactions";
import { RelatedAchievements } from "@/components/detail/related-achievements";
import { TechSheet } from "@/components/detail/tech-sheet";
import { TrailerButton } from "@/components/detail/trailer-button";
import { BackButton } from "@/components/media/back-button";
import { releaseLabel } from "@/components/media/format";
import { MyListButton, ReminderButton } from "@/components/media/library-actions";
import { PartyButton } from "@/components/party/party-button";
import { PlayButton } from "@/components/player/play-button";
import { Badge } from "@/components/ui/badge";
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
    resumeAt: "Seguís en ",
    movie: "la película",
    progress: (name: string) => `Progreso de ${name}`,
  },
  en: {
    seasons: { one: "season", other: "seasons" },
    comingSoon: "Coming soon",
    new: "New",
    resumeAt: "You're on ",
    movie: "the movie",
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
      className="flex min-h-[70dvh] flex-col justify-end gap-5 px-(--rail-inset) pb-8"
    >
      <div className="h-6 w-48 animate-pulse rounded-md bg-surface-2" />
      <div className="h-14 w-2/3 max-w-xl animate-pulse rounded-lg bg-surface-2" />
      <div className="h-5 w-80 animate-pulse rounded-md bg-surface-2" />
      <div className="h-20 w-full max-w-2xl animate-pulse rounded-lg bg-surface-2" />
      <div className="flex gap-3">
        <div className="h-12 w-40 animate-pulse rounded-full bg-surface-2" />
        <div className="h-12 w-36 animate-pulse rounded-full bg-surface-2" />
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

  return (
    <article style={auraStyle(title.palette)} className="flex flex-col gap-12 pb-8">
      <PageAura palette={title.palette} />
      <header
        data-focus-row
        className="relative isolate -mt-[max(env(safe-area-inset-top),1rem)] flex min-h-[78dvh] flex-col justify-end gap-5 overflow-hidden px-(--rail-inset) pt-28 pb-8 tv:mt-0 tv:min-h-[70dvh] tv:pt-8 desktop:-mt-20 desktop:pt-36"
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
        <div className="flex flex-wrap gap-2 motion-safe:animate-fade-up">
          {title.comingSoon && <Badge variant="new">{t.comingSoon}</Badge>}
          {title.isNew && !title.comingSoon && <Badge variant="new">{t.new}</Badge>}
          {title.qualities.map((quality) => (
            <Badge key={quality} variant="quality">
              {quality}
            </Badge>
          ))}
          <Badge variant="neutral">{title.maturity}</Badge>
          {title.languages.audioDescription && <Badge variant="neutral">AD</Badge>}
          {title.languages.subtitles.length > 0 && <Badge variant="neutral">CC</Badge>}
        </div>
        <h1 className="max-w-3xl font-display text-display font-semibold text-balance drop-shadow-[0_6px_32px_rgb(0_0_0/0.55)] motion-safe:animate-fade-up">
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
        {title.tagline && (
          <p className="font-display text-lead font-medium text-aura-1">{title.tagline}</p>
        )}
        <ul className="flex flex-wrap items-center gap-2">
          {[
            String(title.year),
            ...title.genres.map((genre) => genreName(genre, locale)),
            runtime,
          ].map((item) => (
            <li
              key={item}
              className="glass-subtle inline-flex min-h-7 items-center rounded-full px-3 text-caption font-medium text-text-primary"
            >
              {item}
            </li>
          ))}
        </ul>
        {watching && (
          <div className="glass-subtle flex max-w-md flex-col gap-3 rounded-lg px-4 py-3">
            <p className="text-body text-text-primary">
              <span className="text-text-secondary">{t.resumeAt}</span>
              {watching.episode
                ? `${episodeLabel(watching.episode, locale)} · ${watching.episode.name}`
                : t.movie}
              <span className="text-text-secondary">
                {" "}
                · {formatRemaining(remainingMinutes(watching), locale)}
              </span>
            </p>
            <ProgressBar
              value={watchProgress(watching) * 100}
              label={t.progress(title.name)}
              size="thin"
            />
          </div>
        )}
        <p className="max-w-2xl text-body text-text-primary/90">{title.synopsis}</p>
        <div className="flex flex-wrap gap-3">
          {playable && (
            <PlayButton title={title} demo={watching} focusKey="detail:play" initialFocus />
          )}
          {playable && <PartyButton title={title} demo={watching} focusKey="detail:party" />}
          {title.trailerUrl && (
            <TrailerButton
              url={title.trailerUrl}
              name={title.name}
              slug={title.slug}
              variant={playable ? "secondary" : "primary"}
              initialFocus={!playable}
            />
          )}
          {title.comingSoon && (
            <ReminderButton
              slug={title.slug}
              name={title.name}
              release={releaseLabel(title.releaseDate, locale)}
              focusKey="detail:reminder"
            />
          )}
          <MyListButton title={pickSummary(title)} focusKey="detail:my-list" variant="label" />
          <BackButton initialFocus={!playable && !title.trailerUrl} />
        </div>
        <Reactions slug={title.slug} name={title.name} />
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
      <CastRail cast={title.cast} />
      <div
        data-focus-row
        className="grid gap-12 px-(--rail-inset) desktop:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      >
        <TechSheet title={title} locale={locale} />
        <RelatedAchievements achievements={relatedAchievements(title)} locale={locale} />
      </div>
      <MoreLikeThis items={similar} locale={locale} />
    </article>
  );
}
