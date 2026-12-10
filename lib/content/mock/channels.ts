import { oklchToHex } from "@/lib/aura/color";
import type { AuraPalette } from "@/lib/aura/extract";
import type { Locale } from "@/lib/i18n/locales";

import type { Channel } from "../types";
import { slugify } from "./random";
import { demoStream } from "./streams";

export type ChannelCategory =
  | "Series"
  | "Noticias"
  | "Cine"
  | "Deportes"
  | "Infantil"
  | "Música"
  | "Documentales"
  | "Gastronomía"
  | "Viajes"
  | "Cultura";

const CATEGORY_EN: Record<ChannelCategory, string> = {
  Series: "Series",
  Noticias: "News",
  Cine: "Movies",
  Deportes: "Sports",
  Infantil: "Kids",
  Música: "Music",
  Documentales: "Documentaries",
  Gastronomía: "Food",
  Viajes: "Travel",
  Cultura: "Culture",
};

/** La categoría es un id (en español); esto es lo que se muestra. */
export function categoryName(category: string, locale: Locale): string {
  return locale === "en" ? (CATEGORY_EN[category as ChannelCategory] ?? category) : category;
}

const RAW: readonly [name: string, category: ChannelCategory, hue: number][] = [
  ["Aura Uno", "Series", 285],
  ["Pulso Noticias", "Noticias", 20],
  ["Cine Brillo", "Cine", 330],
  ["Andes Deportes", "Deportes", 145],
  ["Planeta Kids", "Infantil", 95],
  ["Onda Sonora", "Música", 310],
  ["Mundo Real", "Documentales", 160],
  ["Cocina Abierta", "Gastronomía", 55],
  ["Ruta Austral", "Viajes", 215],
  ["Clásicos del Sur", "Cine", 40],
  ["Canal Delta", "Noticias", 240],
  ["Teatro en Casa", "Cultura", 350],
  ["Estadio Dos", "Deportes", 125],
  ["Risas", "Series", 75],
  ["Suspenso", "Cine", 255],
  ["Ciencia Viva", "Documentales", 195],
  ["Pequeños Exploradores", "Infantil", 175],
  ["Folk y Raíz", "Música", 30],
  ["Noche Neón", "Series", 300],
  ["Litoral TV", "Cultura", 230],
];

function paletteFromHue(hue: number): AuraPalette {
  return [
    oklchToHex({ l: 0.7, c: 0.16, h: hue }),
    oklchToHex({ l: 0.66, c: 0.17, h: (hue + 40) % 360 }),
    oklchToHex({ l: 0.72, c: 0.13, h: (hue + 300) % 360 }),
  ];
}

export const CHANNELS: readonly (Channel & { category: ChannelCategory })[] = RAW.map(
  ([name, category, hue], index) => {
    const slug = slugify(name);
    return {
      id: `c${String(index + 1).padStart(2, "0")}`,
      slug,
      number: index + 1,
      name,
      category,
      palette: paletteFromHue(hue),
      logo: `/content/channels/${slug}.svg`,
      streamUrl: demoStream(index),
    };
  },
);
