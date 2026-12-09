import { createRandom } from "@/lib/content/mock/random";
import type { ContentProvider } from "@/lib/content/types";

import type { ContinueWatching } from "./types";

/** Cuántos títulos tiene a medio ver el perfil demo. */
const DEMO_ENTRIES = 6;

/**
 * Actividad del perfil demo: títulos a medio ver, siempre los mismos para un catálogo dado.
 * Acompaña al historial real: lo que el perfil activo ve en el player se guarda por perfil
 * (lib/player/progress, sincronizado con la cuenta) y va adelante.
 */
export async function getDemoActivity(provider: ContentProvider): Promise<ContinueWatching[]> {
  const { items } = await provider.getTitles({ sort: "popularity", pageSize: 48 });
  const random = createRandom("perfil-demo");
  const picks = random.shuffle(items.slice(2)).slice(0, DEMO_ENTRIES);

  const entries = await Promise.all(
    picks.map(async (title): Promise<ContinueWatching | null> => {
      const fraction = random.int(18, 82) / 100;
      if (title.type === "series") {
        const seasons = (await provider.getSeasons(title.slug)).filter(
          (season) => season.number > 0 && season.episodes.length > 0,
        );
        if (seasons.length === 0) return null;
        const season = random.pick(seasons);
        const episode = random.pick(season.episodes);
        return {
          title,
          episode: { season: season.number, number: episode.number, name: episode.name },
          durationMinutes: episode.durationMinutes,
          positionMinutes: Math.round(episode.durationMinutes * fraction),
        };
      }
      const full = await provider.getTitle(title.slug);
      const duration = full?.durationMinutes;
      if (!duration) return null;
      return {
        title,
        episode: null,
        durationMinutes: duration,
        positionMinutes: Math.round(duration * fraction),
      };
    }),
  );
  return entries.filter((entry): entry is ContinueWatching => entry !== null);
}
