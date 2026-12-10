import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { Season, TitleSummary } from "@/lib/content";
import {
  continueWatching,
  episodeOrder,
  findEpisode,
  formatClock,
  getProgress,
  isFinished,
  liveOffset,
  mergeContinueWatching,
  nextEpisode,
  PROGRESS_KEY,
  PROGRESS_MAX,
  clearProgress,
  resetProgressCache,
  resumePosition,
  saveProgress,
  shortcutAction,
  spokenClock,
  playTarget,
  watchHref,
  type WatchRecord,
} from "@/lib/player";

const summary = (slug: string): TitleSummary => ({
  id: slug,
  slug,
  type: "series",
  name: slug,
  year: 2026,
  maturity: "ATP",
  genres: [],
  palette: ["#7b5cff", "#e040fb", "#22d3ee"],
  images: { poster: "", backdrop: "", logo: null, depthMap: null },
  qualities: [],
  score: 7,
  isNew: false,
  isKids: false,
  previewUrl: null,
});

const episode = (number: number) => ({
  id: `e${number}`,
  number,
  name: `Episodio ${number}`,
  synopsis: "",
  durationMinutes: 45,
  still: null,
  streamUrl: `https://example.com/${number}.mpd`,
});

const seasons: Season[] = [
  { id: "s2", number: 2, name: "Temporada 2", episodes: [episode(2), episode(1)] },
  { id: "s0", number: 0, name: "Especiales", episodes: [episode(1)] },
  { id: "s1", number: 1, name: "Temporada 1", episodes: [episode(1), episode(3), episode(2)] },
];

const record = (slug: string, position: number, duration: number, updatedAt = 1): WatchRecord => ({
  slug,
  title: summary(slug),
  episode: null,
  position,
  duration,
  updatedAt,
});

describe("reloj", () => {
  it("formatea minutos y horas", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(245.9)).toBe("4:05");
    expect(formatClock(3723)).toBe("1:02:03");
    expect(formatClock(Number.NaN)).toBe("0:00");
    expect(formatClock(-5)).toBe("0:00");
  });

  it("lo dice en palabras para lectores de pantalla", () => {
    expect(spokenClock(3723)).toBe("1 hora 2 minutos 3 segundos");
    expect(spokenClock(120)).toBe("2 minutos");
    expect(spokenClock(0)).toBe("0 segundos");
    expect(spokenClock(7201)).toBe("2 horas 1 segundo");
    expect(spokenClock(3723, "en")).toBe("1 hour 2 minutes 3 seconds");
  });
});

describe("episodios", () => {
  const order = episodeOrder(seasons);

  it("ordena por temporada y número, sin especiales", () => {
    expect(order.map((item) => `${item.season}x${item.number}`)).toEqual([
      "1x1",
      "1x2",
      "1x3",
      "2x1",
      "2x2",
    ]);
  });

  it("encuentra el pedido o cae en el primero", () => {
    expect(findEpisode(order, 2, 1)?.name).toBe("Episodio 1");
    expect(findEpisode(order, 2, 1)?.season).toBe(2);
    expect(findEpisode(order, 9, 9)).toMatchObject({ season: 1, number: 1 });
    expect(findEpisode(order, null, null)).toMatchObject({ season: 1, number: 1 });
    expect(findEpisode([], 1, 1)).toBeNull();
  });

  it("sigue con el próximo, cruzando temporadas", () => {
    expect(nextEpisode(order, { season: 1, number: 3 })).toMatchObject({ season: 2, number: 1 });
    expect(nextEpisode(order, { season: 2, number: 2 })).toBeNull();
    expect(nextEpisode(order, { season: 7, number: 1 })).toBeNull();
  });

  it("arma la URL del player", () => {
    expect(watchHref("dune")).toBe("/watch/dune");
    expect(watchHref("dark", { season: 2, number: 5 })).toBe("/watch/dark?t=2&e=5");
  });
});

describe("señal en vivo", () => {
  it("cae en el punto de la emisión, en loop", () => {
    const start = Date.UTC(2026, 0, 1, 20);
    expect(liveOffset(start, start + 90_000, 600)).toBe(90);
    expect(liveOffset(start, start + 700_000, 600)).toBe(100);
    expect(liveOffset(start, start - 5_000, 600)).toBe(0);
    expect(liveOffset(start, start + 5_000, 0)).toBe(0);
    expect(liveOffset(start, start + 5_000, Number.NaN)).toBe(0);
  });
});

describe("atajos", () => {
  it("traduce las teclas del player", () => {
    expect(shortcutAction(" ")).toBe("toggle");
    expect(shortcutAction("k")).toBe("toggle");
    expect(shortcutAction("J")).toBe("seek-back");
    expect(shortcutAction("l")).toBe("seek-forward");
    expect(shortcutAction("m")).toBe("mute");
    expect(shortcutAction("f")).toBe("fullscreen");
    expect(shortcutAction("c")).toBe("captions");
    expect(shortcutAction("x")).toBeNull();
    expect(shortcutAction("ArrowLeft")).toBeNull();
  });
});

describe("progreso", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetProgressCache();
  });
  afterEach(() => {
    window.localStorage.clear();
    resetProgressCache();
  });

  it("decide cuándo terminó y dónde retomar", () => {
    expect(isFinished(95, 100)).toBe(true);
    expect(isFinished(3000, 3020)).toBe(true);
    expect(isFinished(1200, 3000)).toBe(false);
    expect(isFinished(10, 0)).toBe(false);
    expect(resumePosition(null)).toBe(0);
    expect(resumePosition({ position: 10, duration: 3000 })).toBe(0);
    expect(resumePosition({ position: 1200, duration: 3000 })).toBe(1200);
    expect(resumePosition({ position: 2990, duration: 3000 })).toBe(0);
  });

  it("guarda, lee y borra en el dispositivo", () => {
    saveProgress(record("dark", 600, 3000));
    expect(getProgress("dark")?.position).toBe(600);

    resetProgressCache();
    expect(JSON.parse(window.localStorage.getItem(PROGRESS_KEY) ?? "{}")).toHaveProperty("dark");
    expect(getProgress("dark")?.duration).toBe(3000);

    clearProgress("dark");
    expect(getProgress("dark")).toBeNull();
  });

  it("ignora valores inválidos y datos corruptos", () => {
    saveProgress(record("roto", Number.NaN, 3000));
    saveProgress(record("vacio", 10, 0));
    expect(getProgress("roto")).toBeNull();
    expect(getProgress("vacio")).toBeNull();

    window.localStorage.setItem(PROGRESS_KEY, "{no es json");
    resetProgressCache();
    expect(getProgress("dark")).toBeNull();

    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({ x: { slug: "x" } }));
    resetProgressCache();
    expect(getProgress("x")).toBeNull();
  });

  it("recuerda solo los más recientes", () => {
    for (let index = 0; index < PROGRESS_MAX + 5; index += 1) {
      saveProgress(record(`t${index}`, 100, 3000, index));
    }
    expect(getProgress("t0")).toBeNull();
    expect(getProgress(`t${PROGRESS_MAX + 4}`)).not.toBeNull();
    const stored = JSON.parse(window.localStorage.getItem(PROGRESS_KEY) ?? "{}");
    expect(Object.keys(stored)).toHaveLength(PROGRESS_MAX);
  });

  it("arma 'Seguir viendo' y lo mezcla con la actividad demo sin repetir", () => {
    const map = {
      viejo: record("viejo", 600, 3000, 1),
      nuevo: { ...record("nuevo", 300, 2700, 5), episode: { season: 1, number: 2, name: "B" } },
      visto: record("visto", 2990, 3000, 9),
      apenas: record("apenas", 2, 3000, 8),
    };
    const local = continueWatching(map);
    expect(local.map((entry) => entry.title.slug)).toEqual(["nuevo", "viejo"]);
    expect(local[0]).toMatchObject({ durationMinutes: 45, positionMinutes: 5 });
    expect(local[0]?.episode?.number).toBe(2);

    const demo = [
      { title: summary("viejo"), episode: null, durationMinutes: 50, positionMinutes: 10 },
      { title: summary("otro"), episode: null, durationMinutes: 50, positionMinutes: 10 },
    ];
    const merged = mergeContinueWatching(local, demo);
    expect(merged.map((entry) => entry.title.slug)).toEqual(["nuevo", "viejo", "otro"]);
    expect(merged[1]?.positionMinutes).toBe(10);
  });
});

describe("playTarget y watchHref", () => {
  const record = (position: number, duration: number) => ({
    slug: "serie",
    title: { slug: "serie" } as TitleSummary,
    episode: { season: 2, number: 4, name: "Cuatro" },
    position,
    duration,
    updatedAt: 1,
  });

  it("arma la URL con episodio y avance", () => {
    expect(watchHref("peli")).toBe("/watch/peli");
    expect(watchHref("serie", { season: 1, number: 3 })).toBe("/watch/serie?t=1&e=3");
    expect(watchHref("serie", { season: 1, number: 3 }, 0.424)).toBe(
      "/watch/serie?t=1&e=3&avance=42",
    );
    expect(watchHref("peli", null, 1)).toBe("/watch/peli");
  });

  it("reanuda lo guardado en el dispositivo antes que la actividad demo", () => {
    const demo = { episode: null, durationMinutes: 100, positionMinutes: 50 };
    const target = playTarget("serie", record(600, 1200), demo);
    expect(target).toMatchObject({ href: "/watch/serie?t=2&e=4", resume: true, progress: 0.5 });
  });

  it("sin nada guardado usa la actividad demo con su avance", () => {
    const demo = {
      episode: { season: 1, number: 2, name: "Dos" },
      durationMinutes: 40,
      positionMinutes: 10,
    };
    expect(playTarget("serie", null, demo)).toMatchObject({
      href: "/watch/serie?t=1&e=2&avance=25",
      resume: true,
    });
  });

  it("si lo guardado terminó, deja que el player elija y no dice Reanudar", () => {
    const target = playTarget("serie", record(1190, 1200), null);
    expect(target).toMatchObject({ href: "/watch/serie", resume: false });
    expect(playTarget("peli", null, null)).toMatchObject({ href: "/watch/peli", resume: false });
  });
});
