import { DEFAULT_AURA } from "@/lib/aura";
import { catalog } from "@/lib/content/mock/catalog";
import { compactEpgTitles } from "@/lib/content/mock/epg";
import type { ContentProvider, Rail, TitleSummary } from "@/lib/content/types";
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

const findRail = (rails: readonly Rail[], kind: Rail["kind"]) =>
  rails.find((rail) => rail.kind === kind);

/**
 * Contenido de la Home, en el orden en que se muestra. Combina el catálogo (proveedor) con
 * la actividad demo; lo que vio el perfil activo se suma en el cliente (`home-sections`).
 */
export async function getHomeFeed(provider: ContentProvider): Promise<HomeFeed> {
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
      ? { kind: "continue", id: "continue", title: "Seguir viendo", entries: activity }
      : null,
    titlesSection("for-you", "Tu Aura recomienda", "poster", recommend(history, popular.items)),
    top10.length > 0
      ? { kind: "top10", id: "top10", title: "Top 10 en Argentina hoy", items: top10 }
      : null,
    channels.length > 0
      ? {
          kind: "live",
          id: "live",
          title: "En vivo ahora",
          lineup: { channels, titles: compactEpgTitles(catalog().map((entry) => entry.title)) },
        }
      : null,
    titlesSection("new", "Nuevos estrenos", "poster", findRail(rails, "new")?.items ?? []),
    lastWatched
      ? titlesSection("because", `Porque viste ${lastWatched.name}`, "landscape", because)
      : null,
    titlesSection("trending", "Tendencias", "poster", findRail(rails, "trending")?.items ?? []),
    collectionsSection(rails),
    { kind: "games", id: "games", title: "Jugá en familia", games: GAMES },
    titlesSection(
      "kids",
      "Para toda la familia",
      "landscape",
      findRail(rails, "kids")?.items ?? [],
      { href: "/kids", label: "Entrar a Kids" },
    ),
    upcoming.length > 0
      ? { kind: "coming-soon", id: "coming-soon", title: "Próximamente", items: upcoming }
      : null,
  ];

  return {
    billboard,
    sections: sections.filter((section): section is HomeSection => section !== null),
    genres: Object.fromEntries(genres.map((genre) => [genre.id, genre.name])),
  };
}

/** Juegos en la Home: por ahora Aura Flow, con la paleta de la marca. */
const GAMES: GameSummary[] = [
  {
    id: "aura-flow",
    title: "Aura Flow",
    description: "Dibujen y adivinen títulos desde el celular, con la TV como tablero.",
    href: "/games/aura-flow",
    palette: DEFAULT_AURA,
  },
];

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

function collectionsSection(rails: readonly Rail[]): HomeSection | null {
  const collections = rails
    .filter(isCollectionRail)
    .map(toCollection)
    .filter((collection): collection is CollectionSummary => collection !== null);
  return collections.length > 0
    ? { kind: "collections", id: "collections", title: "Colecciones", collections }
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
