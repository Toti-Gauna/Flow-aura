import type { Program, Title } from "../types";
import type { ChannelCategory } from "./channels";
import { createRandom, type Random } from "./random";

/**
 * Grilla (EPG) determinista: cada canal tiene, para cada día, la misma programación en
 * cualquier ejecución. Los días se cortan en hora de Argentina (UTC−3, sin horario de
 * verano), así la grilla arranca a las 00:00 locales.
 */

/** Lo que la grilla necesita de cada título del catálogo. */
export type EpgTitle = Pick<
  Title,
  | "slug"
  | "name"
  | "synopsis"
  | "type"
  | "isKids"
  | "genres"
  | "durationMinutes"
  | "seasonCount"
  | "comingSoon"
>;

/**
 * Versión liviana para armar la grilla en el cliente (sin sinopsis: la programación sale
 * idéntica, solo cambia el texto descriptivo de cada programa).
 */
export function compactEpgTitles(titles: readonly EpgTitle[]): EpgTitle[] {
  return titles.map(
    ({ slug, name, type, isKids, genres, durationMinutes, seasonCount, comingSoon }) => ({
      slug,
      name,
      synopsis: "",
      type,
      isKids,
      genres,
      durationMinutes,
      seasonCount,
      comingSoon,
    }),
  );
}

export const ARGENTINA_OFFSET_MINUTES = -180;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Fecha local "YYYY-MM-DD" (Argentina) de un instante. */
export function localDayKey(at: Date): string {
  return new Date(at.getTime() + ARGENTINA_OFFSET_MINUTES * MINUTE).toISOString().slice(0, 10);
}

/** Instante UTC de las 00:00 locales del día dado. */
export function localMidnight(dayKey: string): Date {
  return new Date(Date.parse(`${dayKey}T00:00:00Z`) - ARGENTINA_OFFSET_MINUTES * MINUTE);
}

interface Slot {
  name: string;
  synopsis: string;
  genre: string;
  minutes: number;
  titleSlug: string | null;
}

const POOLS: Record<ChannelCategory, readonly string[]> = {
  Noticias: [
    "Primera mañana",
    "Panorama 24",
    "Mediodía informativo",
    "Edición central",
    "Noche de noticias",
    "El mundo hoy",
    "Economía en foco",
    "Clima y rutas",
  ],
  Deportes: [
    "Fútbol de primera",
    "Resumen de la fecha",
    "Básquet nacional",
    "Vuelta al Valle",
    "Tenis: torneo del Plata",
    "Vóley de selecciones",
    "Polo: abierto de invierno",
    "Mesa de análisis",
  ],
  Música: [
    "Sesiones en vivo",
    "Ranking semanal",
    "Rock nacional de colección",
    "Folklore de autor",
    "Noche electrónica",
    "Acústicos en la terraza",
    "Tango para escuchar",
  ],
  Gastronomía: [
    "Cocina de barrio",
    "El horno de barro",
    "Mercados del país",
    "Dulce y salado",
    "Parrilla con ciencia",
    "Recetas en 15 minutos",
  ],
  Viajes: [
    "Pueblos con historia",
    "Rutas del vino",
    "Mochila al hombro",
    "Patagonia salvaje",
    "Ciudades de noche",
    "Islas y costas",
  ],
  Cultura: [
    "Entre libros",
    "Museo abierto",
    "Escenarios",
    "Cine de autor: charla",
    "Arte urbano",
    "Historias de la radio",
  ],
  Documentales: [
    "Planeta azul",
    "Grandes inventos",
    "Vida en la montaña",
    "Ciudades que respiran",
    "Animales del monte",
  ],
  Infantil: [
    "La hora del cuento",
    "Experimentos locos",
    "Dibujá conmigo",
    "Canciones del patio",
    "Mini chefs",
  ],
  Cine: ["Charla de estreno", "Detrás de cámara"],
  Series: ["Avances de la semana", "Maratón de estrenos"],
};

const DURATIONS: Record<ChannelCategory, readonly number[]> = {
  Noticias: [30, 60, 60],
  Deportes: [60, 90, 120],
  Música: [30, 60, 60, 120],
  Gastronomía: [30, 30, 60],
  Viajes: [30, 60],
  Cultura: [30, 60],
  Documentales: [60],
  Infantil: [15, 30, 30],
  Cine: [30],
  Series: [30],
};

/** Qué títulos del catálogo puede emitir cada tipo de canal. */
function eligible(category: ChannelCategory, titles: readonly EpgTitle[]): EpgTitle[] {
  const playable = titles.filter((title) => !title.comingSoon);
  switch (category) {
    case "Cine":
      return playable.filter((t) => t.type === "movie");
    case "Series":
      return playable.filter((t) => t.type === "series" && !t.isKids);
    case "Infantil":
      return playable.filter((t) => t.isKids);
    case "Documentales":
      return playable.filter((t) => t.genres.includes("documental"));
    case "Música":
      return playable.filter((t) => t.genres.includes("musica"));
    default:
      return [];
  }
}

const roundTo = (minutes: number, step: number) =>
  Math.max(step, Math.round(minutes / step) * step);

function nextSlot(category: ChannelCategory, catalog: readonly EpgTitle[], random: Random): Slot {
  const titles = eligible(category, catalog);
  const useCatalog =
    titles.length > 0 && random.chance(category === "Cine" || category === "Series" ? 0.85 : 0.4);
  if (useCatalog) {
    const title = random.pick(titles);
    if (title.type === "series") {
      const season = random.int(1, Math.max(1, title.seasonCount));
      const episode = random.int(1, 8);
      return {
        name: `${title.name} · T${season} E${episode}`,
        synopsis: title.synopsis,
        genre: title.genres[0] ?? category,
        minutes: title.isKids ? 30 : roundTo(title.genres[0] === "comedia" ? 30 : 60, 30),
        titleSlug: title.slug,
      };
    }
    return {
      name: title.name,
      synopsis: title.synopsis,
      genre: title.genres[0] ?? category,
      minutes: roundTo((title.durationMinutes ?? 90) + 10, 15),
      titleSlug: title.slug,
    };
  }
  const name = random.pick(POOLS[category]);
  return {
    name,
    synopsis: `${name}: programación de ${category.toLowerCase()} de Flow Aura.`,
    genre: category,
    minutes: random.pick(DURATIONS[category]),
    titleSlug: null,
  };
}

/** Programación de un canal para un día local completo (00:00 → 24:00). */
export function daySchedule(
  channel: { id: string; slug: string; category: ChannelCategory },
  dayKey: string,
  catalog: readonly EpgTitle[],
): Program[] {
  const random = createRandom(`epg:${channel.slug}:${dayKey}`);
  const start = localMidnight(dayKey).getTime();
  const end = start + DAY;
  const programs: Program[] = [];
  let cursor = start;
  while (cursor < end) {
    const slot = nextSlot(channel.category, catalog, random);
    const finish = Math.min(end, cursor + slot.minutes * MINUTE);
    programs.push({
      id: `${channel.slug}-${dayKey}-${programs.length + 1}`,
      channelId: channel.id,
      name: slot.name,
      synopsis: slot.synopsis,
      genre: slot.genre,
      startsAt: new Date(cursor).toISOString(),
      endsAt: new Date(finish).toISOString(),
      titleSlug: slot.titleSlug,
      isLive: false,
    });
    cursor = finish;
  }
  return programs;
}

/** Programa que se emite en un instante (la grilla cubre el día local completo). */
export function programAt(
  channel: { id: string; slug: string; category: ChannelCategory },
  at: Date,
  catalog: readonly EpgTitle[],
): Program | null {
  const now = at.getTime();
  const program = daySchedule(channel, localDayKey(at), catalog).find(
    (item) => Date.parse(item.startsAt) <= now && now < Date.parse(item.endsAt),
  );
  return program ? { ...program, isLive: true } : null;
}

/** Días locales que toca un rango (inclusive). */
export function daysInRange(from: Date, to: Date): string[] {
  const days: string[] = [];
  let key = localDayKey(from);
  const last = localDayKey(new Date(to.getTime() - 1));
  for (let guard = 0; guard < 400; guard++) {
    days.push(key);
    if (key === last) break;
    key = localDayKey(new Date(localMidnight(key).getTime() + DAY + MINUTE));
  }
  return days;
}
