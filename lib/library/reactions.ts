import { useCallback, useSyncExternalStore } from "react";

import { hashString } from "@/lib/content/mock/random";
import { track } from "@/lib/gamification/store";
import { notifyStoredWrite, scopedKey, subscribeScope, touchesScoped } from "@/lib/profiles/scope";

export const REACTIONS = ["dislike", "like", "love"] as const;
export type Reaction = (typeof REACTIONS)[number];

export const REACTIONS_KEY = "flow-aura:reactions";

const listeners = new Set<() => void>();
/** Reacciones del perfil activo (cada perfil tiene las suyas). */
let cache: Readonly<Record<string, Reaction>> | null = null;
let cacheKey: string | null = null;

function read(): Readonly<Record<string, Reaction>> {
  const key = scopedKey(REACTIONS_KEY);
  if (cache && cacheKey === key) return cache;
  cacheKey = key;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "{}");
    cache =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? Object.fromEntries(
            Object.entries(parsed).filter(([, value]) =>
              (REACTIONS as readonly unknown[]).includes(value),
            ),
          )
        : {};
  } catch {
    cache = {};
  }
  return cache;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (!touchesScoped(event, REACTIONS_KEY)) return;
    cache = null;
    listener();
  };
  const offScope = subscribeScope(() => {
    cache = null;
    listener();
  });
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    offScope();
    window.removeEventListener("storage", onStorage);
  };
}

/** Elige una reacción o, si ya era esa, la quita. */
export function react(slug: string, reaction: Reaction): Reaction | null {
  const { [slug]: current, ...rest } = read();
  const next = current === reaction ? null : reaction;
  cache = next ? { ...rest, [slug]: next } : rest;
  try {
    window.localStorage.setItem(scopedKey(REACTIONS_KEY), JSON.stringify(cache));
  } catch {
    // Sin almacenamiento: la reacción vive en esta pestaña.
  }
  notifyStoredWrite(REACTIONS_KEY);
  listeners.forEach((listener) => listener());
  // Calificar suma una vez por título (el motor deduplica por el id).
  if (next) track({ type: "rate", id: `calificar:${slug}`, slug });
  return next;
}

/** Solo tests. */
export function resetReactionsCache(): void {
  cache = null;
}

/**
 * Cuánta gente eligió cada reacción: una base estable por título, a la que se suma la del
 * perfil. Los conteos reales entre cuentas necesitan agregarlos en el servidor (roadmap).
 */
export function reactionCounts(slug: string, mine: Reaction | null): Record<Reaction, number> {
  const seed = hashString(`reacciones:${slug}`);
  const base: Record<Reaction, number> = {
    dislike: 20 + (seed % 140),
    like: 400 + ((seed >>> 8) % 2600),
    love: 150 + ((seed >>> 16) % 1800),
  };
  if (mine) base[mine] += 1;
  return base;
}

export function useReaction(slug: string): [Reaction | null, (reaction: Reaction) => void] {
  const mine = useSyncExternalStore(
    subscribe,
    () => read()[slug] ?? null,
    () => null,
  );
  const choose = useCallback((reaction: Reaction) => void react(slug, reaction), [slug]);
  return [mine, choose];
}
