import type { TitleSummary } from "@/lib/content/types";

/**
 * Afinidad por género a partir del historial: lo más reciente pesa más (1, 1/2, 1/3…).
 */
export function genreAffinity(history: readonly TitleSummary[]): Map<string, number> {
  const affinity = new Map<string, number>();
  history.forEach((title, index) => {
    const weight = 1 / (index + 1);
    for (const genre of title.genres) affinity.set(genre, (affinity.get(genre) ?? 0) + weight);
  });
  return affinity;
}

/**
 * "Tu Aura recomienda": candidatos ordenados por afinidad con el historial, sin repetir lo
 * que ya se está viendo. El puntaje del público desempata; a igualdad, se respeta el orden
 * de los candidatos (popularidad).
 */
export function recommend(
  history: readonly TitleSummary[],
  candidates: readonly TitleSummary[],
  limit = 20,
): TitleSummary[] {
  const seen = new Set(history.map((title) => title.slug));
  const affinity = genreAffinity(history);
  return candidates
    .filter((title) => !seen.has(title.slug))
    .map((title, order) => ({
      title,
      order,
      score:
        title.genres.reduce((sum, genre) => sum + (affinity.get(genre) ?? 0), 0) +
        title.score / 100,
    }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map(({ title }) => title);
}
