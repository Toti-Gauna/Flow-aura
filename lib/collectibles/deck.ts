import { createRandom } from "@/lib/content/mock/random";
import type { TitleSummary } from "@/lib/content/types";
import type { Locale } from "@/lib/i18n/locales";

/**
 * Cartas coleccionables (fase 8: la carta 3D y el álbum; la fase 10 las va a entregar por
 * misiones). Un álbum por temporada con los títulos más vistos: los primeros puestos son
 * las cartas más raras.
 */
export type Rarity = "comun" | "rara" | "epica" | "legendaria";

export interface RarityInfo {
  label: Readonly<Record<Locale, string>>;
  /** 1 a 4. */
  stars: number;
  /** Marco: degradé de tres colores. */
  frame: readonly [string, string, string];
  /** Lámina holográfica. */
  foil: boolean;
}

export const RARITY: Record<Rarity, RarityInfo> = {
  comun: {
    label: { es: "Común", en: "Common" },
    stars: 1,
    frame: ["#9aa3b2", "#5d6473", "#c9d0dc"],
    foil: false,
  },
  rara: {
    label: { es: "Rara", en: "Rare" },
    stars: 2,
    frame: ["#00ddb3", "#22d3ee", "#0e7c86"],
    foil: true,
  },
  epica: {
    label: { es: "Épica", en: "Epic" },
    stars: 3,
    frame: ["#a78bfa", "#7b5cff", "#f472b6"],
    foil: true,
  },
  legendaria: {
    label: { es: "Legendaria", en: "Legendary" },
    stars: 4,
    frame: ["#ffd76a", "#f59e0b", "#fff3c4"],
    foil: true,
  },
};

export interface CollectibleCard {
  id: string;
  /** 1 a `total`. */
  number: number;
  total: number;
  title: TitleSummary;
  rarity: Rarity;
  /** El perfil demo ya la tiene. */
  collected: boolean;
}

export const ALBUM_SIZE = 24;

/** Rareza según el puesto de popularidad (0 = el más visto). */
export function rarityFor(rank: number): Rarity {
  if (rank < 2) return "legendaria";
  if (rank < 6) return "epica";
  if (rank < 14) return "rara";
  return "comun";
}

/**
 * Álbum de temporada: una carta por título (en orden de popularidad) y, para el perfil demo,
 * un 40 % conseguidas, siempre las mismas; la primera legendaria siempre está.
 */
export function buildAlbum(titles: readonly TitleSummary[], size = ALBUM_SIZE): CollectibleCard[] {
  const random = createRandom("album-temporada-1");
  const picked = titles.slice(0, size);
  return picked.map((title, index) => ({
    id: `t1-${title.slug}`,
    number: index + 1,
    total: picked.length,
    title,
    rarity: rarityFor(index),
    collected: index === 0 || random.chance(0.4),
  }));
}

export function albumProgress(cards: readonly Pick<CollectibleCard, "collected">[]) {
  const collected = cards.filter((card) => card.collected).length;
  return { collected, total: cards.length };
}
