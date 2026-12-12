"use client";

import { ChevronRight } from "lucide-react";

import { CARD_ESTIMATE } from "@/components/media/card-sizes";
import { ContinueWatchingCard, Top10Card, UpcomingCard } from "@/components/media/cards";
import { CollectionCard } from "@/components/media/collection-card";
import { GameCard } from "@/components/media/game-card";
import { ChannelCard } from "@/components/media/live-cards";
import { Rail, type RailImage } from "@/components/media/rail";
import { TitleRail } from "@/components/media/title-rail";
import { FocusableLink } from "@/components/tv";
import type { HomeSection } from "@/lib/home/types";
import type { ContinueWatching } from "@/lib/library/types";
import { continueWatching, mergeContinueWatching, useProgressMap } from "@/lib/player/progress";

export interface HomeSectionProps {
  section: HomeSection;
  /** Arte de la sección siguiente, para precargar cuando esta recibe el foco. */
  preloadNext?: readonly RailImage[];
  /** Los primeros ítems se ven al entrar: su arte carga con prioridad. */
  eager?: boolean;
}

const EAGER_ITEMS = 6;

/** Rail de la Home según el tipo de sección. */
export function HomeSectionRail({ section, preloadNext, eager = false }: HomeSectionProps) {
  const common = { id: section.id, title: section.title, preloadNext };
  const preloadItem = (index: number) => eager && index < EAGER_ITEMS;

  switch (section.kind) {
    case "continue":
      return <ContinueRail common={common} demo={section.entries} preloadItem={preloadItem} />;
    case "titles":
      return (
        <TitleRail
          {...common}
          items={section.items}
          card={section.card}
          eagerItems={eager ? EAGER_ITEMS : 0}
          action={
            section.more && (
              <FocusableLink
                href={section.more.href}
                focusKey={`${section.id}:more`}
                className="glass-subtle inline-flex min-h-9 items-center gap-1 rounded-full pr-2.5 pl-4 text-caption font-semibold text-text-primary transition-colors hover:bg-white/14 data-[focused=true]:bg-aura-1 data-[focused=true]:text-bg"
              >
                {section.more.label}
                <ChevronRight aria-hidden className="size-4" />
              </FocusableLink>
            )
          }
        />
      );
    case "top10":
      return (
        <Rail
          {...common}
          items={section.items}
          getKey={(title) => title.slug}
          estimateWidth={CARD_ESTIMATE.top10}
          renderItem={(title, index) => (
            <Top10Card title={title} rank={index + 1} preload={preloadItem(index)} />
          )}
        />
      );
    case "live":
      return (
        <Rail
          {...common}
          items={section.lineup.channels}
          getKey={(channel) => channel.slug}
          estimateWidth={CARD_ESTIMATE.channel}
          renderItem={(channel) => <ChannelCard channel={channel} titles={section.lineup.titles} />}
        />
      );
    case "collections":
      return (
        <Rail
          {...common}
          items={section.collections}
          getKey={(collection) => collection.id}
          estimateWidth={CARD_ESTIMATE.collection}
          renderItem={(collection) => <CollectionCard collection={collection} />}
        />
      );
    case "games":
      return (
        <Rail
          {...common}
          items={section.games}
          getKey={(game) => game.id}
          estimateWidth={CARD_ESTIMATE.collection}
          renderItem={(game) => <GameCard game={game} />}
        />
      );
    case "coming-soon":
      return (
        <Rail
          {...common}
          items={section.items}
          getKey={(item) => item.title.slug}
          estimateWidth={CARD_ESTIMATE.upcoming}
          renderItem={(item) => (
            <UpcomingCard title={item.title} releaseDate={item.releaseDate} railId={section.id} />
          )}
        />
      );
  }
}

/** "Seguir viendo": lo visto en este dispositivo primero y, detrás, la actividad demo. */
function ContinueRail({
  common,
  demo,
  preloadItem,
}: {
  common: { id: string; title: string; preloadNext?: readonly RailImage[] };
  demo: readonly ContinueWatching[];
  preloadItem: (index: number) => boolean;
}) {
  const local = continueWatching(useProgressMap());
  return (
    <Rail
      {...common}
      items={mergeContinueWatching(local, demo)}
      getKey={(entry) => entry.title.slug}
      estimateWidth={CARD_ESTIMATE.landscape}
      renderItem={(entry, index) => (
        <ContinueWatchingCard entry={entry} preload={preloadItem(index)} />
      )}
    />
  );
}
