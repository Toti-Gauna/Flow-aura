import type { ReactNode } from "react";
import { expect, waitFor } from "storybook/test";

import { AuraScope } from "@/components/aura";
import {
  ContinueWatchingCard,
  LandscapeCard,
  PosterCard,
  Top10Card,
  UpcomingCard,
} from "@/components/media/cards";
import { GenreNamesProvider } from "@/components/media/catalog-context";
import { CollectionCard } from "@/components/media/collection-card";
import { GameCard } from "@/components/media/game-card";
import { HeroBillboard } from "@/components/media/hero/hero-billboard";
import { ChannelCard } from "@/components/media/live-cards";
import { PreviewProvider } from "@/components/media/preview";
import { TitleRail } from "@/components/media/title-rail";
import { DEFAULT_AURA } from "@/lib/aura";
import { catalog } from "@/lib/content/mock/catalog";
import { CHANNELS } from "@/lib/content/mock/channels";
import { compactEpgTitles } from "@/lib/content/mock/epg";
import { GENRES } from "@/lib/content/mock/genres";
import type { Title } from "@/lib/content/types";

import preview from "../../.storybook/preview";

/**
 * Piezas de la Home: destacado rotativo, rails virtualizados y las cards con su preview.
 * Pasá el mouse (desktop) o mantené apretada una card (mobile) para abrir la preview; en TV
 * se navega con las flechas y la card enfocada se anuncia en el encabezado del rail.
 */
const meta = preview.meta({
  title: "Medios/Home",
  parameters: {
    layout: "fullscreen",
    nextjs: { appDirectory: true, navigation: { pathname: "/home" } },
  },
  decorators: [
    (Story) => (
      <AuraScope className="min-h-dvh p-(--page-inset) [--page-inset:1.5rem] [--rail-inset:var(--page-inset)]">
        <GenreNamesProvider genres={Object.fromEntries(GENRES.map((g) => [g.id, g.name]))}>
          <PreviewProvider>
            <Story />
          </PreviewProvider>
        </GenreNamesProvider>
      </AuraScope>
    ),
  ],
});

export default meta;

const base = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`;
/** El catálogo demo con las rutas de arte servidas por Storybook. */
const titles: Title[] = catalog().map(({ title }) => ({
  ...title,
  images: {
    ...title.images,
    poster: base(title.images.poster),
    backdrop: base(title.images.backdrop),
  },
}));
const playable = titles.filter((title) => !title.comingSoon);
const series = playable.find((title) => title.type === "series") ?? playable[0]!;
const movie = playable.find((title) => title.type === "movie") ?? playable[1]!;
const upcoming = titles.filter((title) => title.comingSoon);

export const Destacado = meta.story({
  render: () => <HeroBillboard titles={playable.slice(0, 4)} />,
  play: async ({ canvas }) => {
    const dots = canvas.getByRole("group", { name: "Elegir destacado" });
    await expect(dots.querySelectorAll("button")).toHaveLength(4);
    await expect(canvas.getByRole("link", { name: "Ver ficha" })).toBeVisible();
  },
});

export const Cards = meta.story({
  render: () => (
    <div className="flex flex-col gap-8">
      <Row title="Póster y apaisada">
        <PosterCard title={series} preload />
        <LandscapeCard title={movie} preload />
      </Row>
      <Row title="Top 10">
        <Top10Card title={playable[2]!} rank={1} />
        <Top10Card title={playable[3]!} rank={10} />
      </Row>
      <Row title="Seguir viendo">
        <ContinueWatchingCard
          entry={{
            title: series,
            episode: { season: 2, number: 5, name: "La promesa" },
            durationMinutes: 52,
            positionMinutes: 29,
          }}
        />
        <ContinueWatchingCard
          entry={{ title: movie, episode: null, durationMinutes: 118, positionMinutes: 40 }}
        />
      </Row>
      <Row title="En vivo, colecciones y juegos">
        <ChannelCard
          channel={{ ...CHANNELS[0]!, logo: base(CHANNELS[0]!.logo) }}
          titles={compactEpgTitles(playable)}
        />
        <CollectionCard
          collection={{
            id: "binge",
            title: "Series para maratonear",
            count: 20,
            posters: playable.slice(4, 7).map((title) => title.images.poster),
            palette: playable[4]!.palette,
          }}
        />
        <GameCard
          game={{
            id: "aura-flow",
            title: "Aura Flow",
            description: "Dibujen y adivinen títulos desde el celular, con la TV como tablero.",
            href: "/games/aura-flow",
            palette: DEFAULT_AURA,
          }}
        />
      </Row>
      {upcoming[0] && (
        <Row title="Próximamente">
          <UpcomingCard title={upcoming[0]} releaseDate="2027-03-12" railId="coming-soon" />
        </Row>
      )}
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("T2 · E5 · La promesa")).toBeVisible();
    await expect(canvas.getByText("Faltan 1 h 18 min")).toBeVisible();
    await waitFor(() => expect(canvas.getAllByText("En vivo").length).toBeGreaterThan(0));
    await expect(canvas.getByRole("button", { name: /Recordarme/ })).toBeVisible();
  },
});

export const RailVirtualizado = meta.story({
  name: "Rail virtualizado",
  render: () => (
    <div className="-mx-(--page-inset)">
      <TitleRail id="story" title="Tendencias" items={playable} eagerItems={6} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    // Sólo se montan las cards visibles (más el overscan), no las del catálogo entero.
    await waitFor(() =>
      expect(canvasElement.querySelectorAll("li[data-rail-item]").length).toBeLessThan(
        playable.length,
      ),
    );
  },
});

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-caption tracking-widest text-text-secondary uppercase">{title}</h2>
      <div className="flex flex-wrap items-start gap-4">{children}</div>
    </section>
  );
}
