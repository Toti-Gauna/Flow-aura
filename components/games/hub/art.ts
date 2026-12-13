import { existsSync } from "node:fs";
import { join } from "node:path";

import type { GameEntry } from "@/lib/games/registry";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Textura de la tarjeta de un juego, si hay una. Corre en el servidor: usa `entry.art` cuando
 * el registro la declara y, si no, mira si existe `public/textures/games/<slug>.webp`. Sin
 * archivo no hay URL, así que el navegador nunca pide una imagen que no está (nada de 404):
 * la tarjeta queda con su arte generado.
 */
export function gameArt(entry: Pick<GameEntry, "slug" | "art">): string | undefined {
  const path = entry.art ?? `/textures/games/${entry.slug}.webp`;
  if (/^https?:\/\//.test(path)) return path;
  try {
    if (!existsSync(join(process.cwd(), "public", path))) return undefined;
  } catch {
    return undefined;
  }
  return `${BASE_PATH}${path}`;
}

/** slug → textura, solo de los juegos que la tienen. */
export function gameArts(games: readonly GameEntry[]): Record<string, string> {
  const arts: Record<string, string> = {};
  for (const game of games) {
    const art = gameArt(game);
    if (art) arts[game.slug] = art;
  }
  return arts;
}
