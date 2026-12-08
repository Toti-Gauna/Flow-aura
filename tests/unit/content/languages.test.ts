import { describe, expect, it } from "vitest";

import { languageList, languageName } from "@/lib/content/languages";
import { relatedAchievements } from "@/lib/gamification/related";
import { episodeProgress } from "@/lib/library/types";

describe("idiomas de la ficha", () => {
  it("nombra los idiomas en español, con mayúscula", () => {
    expect(languageName("en")).toBe("Inglés");
    expect(languageName("pt")).toBe("Portugués");
    expect(languageList(["es", "en", "pt"])).toBe("Español, Inglés y Portugués");
  });
});

describe("progreso por episodio", () => {
  const watching = {
    episode: { season: 2, number: 3, name: "x" },
    durationMinutes: 40,
    positionMinutes: 10,
  };
  it("los anteriores están vistos, el actual a medias y los siguientes sin empezar", () => {
    expect(episodeProgress(watching, 1, 9)).toBe(1);
    expect(episodeProgress(watching, 2, 2)).toBe(1);
    expect(episodeProgress(watching, 2, 3)).toBe(0.25);
    expect(episodeProgress(watching, 2, 4)).toBe(0);
    expect(episodeProgress(null, 1, 1)).toBe(0);
  });
});

describe("logros vinculados", () => {
  it("una serie suma a episodios y una película a películas, y ambas a géneros", () => {
    const series = relatedAchievements({ type: "series" }).map((item) => item.metric);
    const movie = relatedAchievements({ type: "movie" }).map((item) => item.metric);
    expect(series).toEqual(["episodes_watched", "genres_explored"]);
    expect(movie).toEqual(["movies_watched", "genres_explored"]);
  });
});
