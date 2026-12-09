import { createRandom } from "@/lib/content/mock/random";

import {
  applyEvents,
  createState,
  type EventInput,
  type GameEvent,
  type GamificationState,
} from "./engine";
import { addDays, dayKey, dayStart } from "./time";

/** Lo que el historial demo necesita de un título. */
export interface DemoTitle {
  slug: string;
  name: string;
  type: "movie" | "series" | "special";
  genres: readonly string[];
}

/** Días de historial del perfil demo (hasta ayer: hoy queda para jugar). */
export const DEMO_DAYS = 45;
const MINUTE = 60_000;

/**
 * Historial de los perfiles demo: 45 días de uso pasados por el mismo motor (así los logros,
 * las misiones, la racha y el pase salen de eventos reales). Siempre el mismo para una semilla
 * y un catálogo. Los perfiles de una cuenta arrancan de cero.
 */
export function demoState(
  seed: string,
  now: number,
  titles: readonly DemoTitle[],
): GamificationState {
  const random = createRandom(`demo:${seed}`);
  const today = dayKey(now);
  const first = addDays(today, -DEMO_DAYS);
  const state = createState(seed, dayStart(first));
  if (titles.length === 0) return state;

  const favorites = titles.slice(0, Math.min(6, titles.length));
  let listSize = 4;
  const events: GameEvent[] = [];
  const push = (event: EventInput & { at: number }) => {
    events.push({ ...event, id: `demo:${seed}:${events.length}` } as GameEvent);
  };

  for (let offset = DEMO_DAYS; offset >= 1; offset--) {
    const day = addDays(today, -offset);
    // Algún día suelto sin actividad al principio; los últimos 12, todos (la racha).
    if (offset > 12 && random.chance(0.14)) continue;
    const lateNight = offset === 9;
    let clock = dayStart(day) + (lateNight ? 2 : random.int(18, 21)) * 60 * MINUTE;
    push({ type: "visit", at: clock, tv: random.chance(0.3) });

    const sessions = random.int(1, 3);
    for (let session = 0; session < sessions; session++) {
      const title = random.chance(0.65) ? random.pick(favorites) : random.pick(titles);
      const tv = random.chance(0.25);
      const chunks = random.int(2, 6);
      for (let chunk = 0; chunk < chunks; chunk++) {
        clock += 10 * MINUTE;
        push({
          type: "watch",
          at: clock,
          slug: title.slug,
          name: title.name,
          minutes: 10,
          genres: title.genres,
          tv,
          resumed: session === 0 && chunk === 0 && random.chance(0.5),
          fromSearch: chunk === 0 && random.chance(0.12),
        });
      }
      if (title.type === "movie") {
        if (chunks >= 4) {
          push({
            type: "complete",
            at: clock,
            slug: title.slug,
            kind: "movie",
            genres: title.genres,
          });
        }
      } else {
        push({
          type: "complete",
          at: clock,
          slug: `${title.slug}:${day}:${session}`,
          kind: "episode",
          genres: title.genres,
          seasonFinale: random.chance(0.05),
        });
      }
      if (random.chance(0.3)) push({ type: "rate", at: clock + MINUTE, slug: title.slug });
    }
    if (random.chance(0.2)) {
      push({ type: "watch", at: clock + 5 * MINUTE, slug: "en-vivo", minutes: 10, live: true });
    }
    if (random.chance(0.25)) {
      listSize += 1;
      push({
        type: "list",
        at: clock + 2 * MINUTE,
        slug: random.pick(titles).slug,
        size: listSize,
      });
    }
    if (random.chance(0.3)) {
      push({ type: "trailer", at: clock + 3 * MINUTE, slug: random.pick(titles).slug });
    }
    if (random.chance(0.22)) {
      push({
        type: "aura-flow",
        at: clock + 20 * MINUTE,
        rounds: random.int(3, 6),
        xp: random.int(60, 160),
      });
    }
    if (offset % 8 === 3) {
      push({ type: "party", at: clock + 30 * MINUTE, host: random.chance(0.4) });
    }
  }
  return applyEvents(state, events).state;
}
