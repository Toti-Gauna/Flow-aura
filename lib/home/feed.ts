import { DEFAULT_AURA } from "@/lib/aura";
import { catalog } from "@/lib/content/mock/catalog";
import { compactEpgTitles } from "@/lib/content/mock/epg";
import type { ContentProvider, Rail, TitleSummary } from "@/lib/content/types";
import { defineCopy } from "@/lib/i18n/copy";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales";
import { getDemoActivity, recommend } from "@/lib/library";

import type { CollectionSummary, GameSummary, HomeFeed, HomeSection, UpcomingTitle } from "./types";

/** Rails del proveedor que se muestran como colecciones temáticas. */
export function isCollectionRail(rail: Rail): boolean {
  return rail.kind === "collection" || rail.kind === "genre";
}

export function toCollection(rail: Rail): CollectionSummary | null {
  const first = rail.items[0];
  if (!first) return null;
  return {
    id: rail.id,
    title: rail.title,
    count: rail.items.length,
    posters: rail.items.slice(0, 3).map((title) => title.images.poster),
    palette: first.palette,
  };
}

const copy = defineCopy({
  es: {
    continue: "Seguir viendo",
    forYou: "Tu Aura recomienda",
    top10: "Top 10 en Argentina hoy",
    live: "En vivo ahora",
    new: "Nuevos estrenos",
    because: (name: string) => `Porque viste ${name}`,
    trending: "Tendencias",
    games: "Jugá en familia",
    kids: "Para toda la familia",
    enterKids: "Entrar a Kids",
    comingSoon: "Próximamente",
    collections: "Colecciones",
    auraFlow: "Dibujen y adivinen títulos desde el celular, con la TV como tablero.",
  },
  en: {
    continue: "Continue watching",
    forYou: "Your Aura recommends",
    top10: "Top 10 in Argentina today",
    live: "Live now",
    new: "New releases",
    because: (name: string) => `Because you watched ${name}`,
    trending: "Trending",
    games: "Play as a family",
    kids: "For the whole family",
    enterKids: "Go to Kids",
    comingSoon: "Coming soon",
    collections: "Collections",
    auraFlow: "Draw and guess titles from your phone, with the TV as the board.",
  },
});

const findRail = (rails: readonly Rail[], kind: Rail["kind"]) =>
  rails.find((rail) => rail.kind === kind);

/**
 * Contenido de la Home, en el orden en que se muestra. Combina el catálogo (proveedor) con
 * la actividad demo; lo que vio el perfil activo se suma en el cliente (`home-sections`).
 */
export async function getHomeFeed(
  provider: ContentProvider,
  locale: Locale = DEFAULT_LOCALE,
): Promise<HomeFeed> {
  const t = copy[locale];
  const [billboard, rails, top10, activity, popular, channels, genres] = await Promise.all([
    provider.getBillboard(5),
    provider.getHomeRails(),
    provider.getTop10(),
    getDemoActivity(provider),
    provider.getTitles({ sort: "popularity", pageSize: 60 }),
    provider.getChannels(),
    provider.getGenres(),
  ]);

  const history = activity.map((entry) => entry.title);
  const lastWatched = history[0];
  const [because, upcoming] = await Promise.all([
    lastWatched ? provider.getSimilar(lastWatched.slug, 16) : Promise.resolve([]),
    upcomingTitles(provider, findRail(rails, "coming-soon")?.items ?? []),
  ]);

  const sections: (HomeSection | null)[] = [
    activity.length > 0
      ? { kind: "continue", id: "continue", title: t.continue, entries: activity }
      : null,
    titlesSection("for-you", t.forYou, "poster", recommend(history, popular.items)),
    top10.length > 0 ? { kind: "top10", id: "top10", title: t.top10, items: top10 } : null,
    channels.length > 0
      ? {
          kind: "live",
          id: "live",
          title: t.live,
          lineup: { channels, titles: compactEpgTitles(catalog().map((entry) => entry.title)) },
        }
      : null,
    titlesSection("new", t.new, "poster", findRail(rails, "new")?.items ?? []),
    lastWatched
      ? titlesSection("because", t.because(lastWatched.name), "landscape", because)
      : null,
    titlesSection("trending", t.trending, "poster", findRail(rails, "trending")?.items ?? []),
    collectionsSection(rails, t.collections),
    {
      kind: "games",
      id: "games",
      title: t.games,
      games: [{ ...AURA_FLOW, description: t.auraFlow }],
    },
    titlesSection("kids", t.kids, "landscape", findRail(rails, "kids")?.items ?? [], {
      href: "/kids",
      label: t.enterKids,
    }),
    upcoming.length > 0
      ? { kind: "coming-soon", id: "coming-soon", title: t.comingSoon, items: upcoming }
      : null,
  ];

  return {
    billboard,
    sections: sections.filter((section): section is HomeSection => section !== null),
    genres: Object.fromEntries(genres.map((genre) => [genre.id, genre.name])),
  };
}

/** Juegos en la Home: por ahora Aura Flow, con la paleta de la marca. */
const AURA_FLOW: Omit<GameSummary, "description"> = {
  id: "aura-flow",
  title: "Aura Flow",
  href: "/games/aura-flow",
  palette: DEFAULT_AURA,
};

function titlesSection(
  id: string,
  title: string,
  card: "poster" | "landscape",
  items: readonly TitleSummary[],
  more?: { href: string; label: string },
): HomeSection | null {
  return items.length > 0
    ? { kind: "titles", id, title, card, items: items.slice(0, 20), ...(more && { more }) }
    : null;
}

function collectionsSection(rails: readonly Rail[], title: string): HomeSection | null {
  const collections = rails
    .filter(isCollectionRail)
    .map(toCollection)
    .filter((collection): collection is CollectionSummary => collection !== null);
  return collections.length > 0
    ? { kind: "collections", id: "collections", title, collections }
    : null;
}

async function upcomingTitles(
  provider: ContentProvider,
  items: readonly TitleSummary[],
): Promise<UpcomingTitle[]> {
  const titles = await Promise.all(items.slice(0, 12).map((item) => provider.getTitle(item.slug)));
  return titles.flatMap((title, index) => {
    const summary = items[index];
    return title && summary ? [{ title: summary, releaseDate: title.releaseDate }] : [];
  });
}
