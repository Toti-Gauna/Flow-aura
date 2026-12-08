import type { Title } from "@/lib/content/types";

import { ACHIEVEMENTS, type AchievementDef } from "./catalog";

/**
 * Logros a los que suma mirar un título: el primer nivel de cada familia que avanza (series o
 * películas, y exploración de géneros). El progreso real llega con el motor de la fase 10.
 */
export function relatedAchievements(title: Pick<Title, "type">): AchievementDef[] {
  const metrics = [
    title.type === "series" ? "episodes_watched" : "movies_watched",
    "genres_explored",
  ];
  return metrics.flatMap((metric) => {
    const first = ACHIEVEMENTS.find((achievement) => achievement.metric === metric);
    return first ? [first] : [];
  });
}
