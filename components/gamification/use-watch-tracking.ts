"use client";

import { useCallback, useRef, useState } from "react";

import { readDevice } from "@/lib/device/store";
import { cameFromSearch } from "@/lib/gamification/signals";
import { track } from "@/lib/gamification/store";
import { isFinished } from "@/lib/player/progress";

export interface WatchMeta {
  slug: string;
  name: string;
  genres: readonly string[];
  live?: boolean;
  /** Se retomó desde el progreso guardado. */
  resumed?: boolean;
  /** Distingue los episodios: cada uno es una sesión. */
  part?: string;
  /** Qué cuenta al terminar (`null`: en vivo, no termina). */
  kind?: "movie" | "episode" | null;
  /** Último episodio de su temporada. */
  seasonFinale?: boolean;
}

/** Para contar como visto hay que haber mirado el 40 % (o 10 minutos) de verdad. */
const MIN_WATCHED_SHARE = 0.4;
const MIN_WATCHED_SECONDS = 600;

/**
 * Suma los segundos que se miran de verdad (los informa el player cada 5 s) y registra un
 * evento por minuto completo; al llegar al final (habiendo mirado una parte real, no saltando)
 * registra el episodio o la película. Los ids son estables: si algo se informa dos veces, el
 * motor lo cuenta una.
 */
export function useWatchTracking(meta: WatchMeta) {
  const [session] = useState(() => Math.random().toString(36).slice(2, 10));
  const progress = useRef({
    part: "",
    seconds: 0,
    minutes: 0,
    fromSearch: false,
    finished: false,
  });

  const sync = useCallback(() => {
    const current = progress.current;
    const part = meta.part ?? "";
    if (current.part === part) return current;
    current.part = part;
    current.seconds = 0;
    current.minutes = 0;
    current.finished = false;
    current.fromSearch = cameFromSearch(meta.slug);
    return current;
  }, [meta.part, meta.slug]);

  const tick = useCallback(
    (seconds: number) => {
      const current = sync();
      const part = current.part;
      if (current.minutes === 0 && current.seconds === 0) {
        current.fromSearch = cameFromSearch(meta.slug);
      }
      current.seconds += seconds;
      while (current.seconds >= 60) {
        current.seconds -= 60;
        current.minutes += 1;
        track({
          type: "watch",
          id: `ver:${session}:${meta.slug}:${part}:${current.minutes}`,
          slug: meta.slug,
          name: meta.name,
          minutes: 1,
          genres: meta.genres.slice(0, 8),
          live: meta.live,
          tv: readDevice() === "tv",
          resumed: meta.resumed,
          fromSearch: current.fromSearch,
        });
      }
    },
    [sync, meta.slug, meta.name, meta.genres, meta.live, meta.resumed, session],
  );

  const progressed = useCallback(
    (position: number, duration: number) => {
      const current = sync();
      if (!meta.kind || current.finished || duration <= 0) return;
      if (!isFinished(position, duration)) return;
      const watched = current.minutes * 60 + current.seconds;
      if (watched < Math.min(duration * MIN_WATCHED_SHARE, MIN_WATCHED_SECONDS)) return;
      current.finished = true;
      track({
        type: "complete",
        id: `fin:${meta.slug}:${current.part}`,
        slug: meta.slug,
        kind: meta.kind,
        genres: meta.genres.slice(0, 8),
        seasonFinale: meta.seasonFinale,
      });
    },
    [sync, meta.kind, meta.slug, meta.genres, meta.seasonFinale],
  );

  return { tick, progressed };
}
