import { TYPE_LABEL } from "@/components/media/format";
import { languageList } from "@/lib/content/languages";
import { genreName } from "@/lib/content/mock/genres";
import type { Title } from "@/lib/content/types";
import { defineCopy } from "@/lib/i18n/copy";
import { dateFormat, formatList, plural } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";

const copy = defineCopy({
  es: {
    heading: "Ficha técnica",
    type: "Tipo",
    premiere: "Estreno",
    release: "Lanzamiento",
    duration: "Duración",
    seasons: "Temporadas",
    seasonForms: { one: "temporada", other: "temporadas" },
    genres: "Géneros",
    rating: "Clasificación",
    quality: "Calidad",
    audio: "Audio",
    original: "Original",
    subtitles: "Subtítulos",
    none: "No disponibles",
    audioDescription: "Audiodescripción",
    available: "Disponible",
    unavailable: "No disponible",
    score: "Puntaje del público",
    creators: "Dirección y creación",
  },
  en: {
    heading: "Technical details",
    type: "Type",
    premiere: "Premieres",
    release: "Release",
    duration: "Runtime",
    seasons: "Seasons",
    seasonForms: { one: "season", other: "seasons" },
    genres: "Genres",
    rating: "Rating",
    quality: "Quality",
    audio: "Audio",
    original: "Original",
    subtitles: "Subtitles",
    none: "Not available",
    audioDescription: "Audio description",
    available: "Available",
    unavailable: "Not available",
    score: "Audience score",
    creators: "Directed and created by",
  },
});

function releaseDate(iso: string, locale: Locale): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? iso
    : dateFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(date);
}

function duration(title: Title, locale: Locale): string {
  if (title.durationMinutes) {
    const hours = Math.floor(title.durationMinutes / 60);
    const minutes = title.durationMinutes % 60;
    return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
  }
  return `${title.seasonCount} ${plural(locale, title.seasonCount, copy[locale].seasonForms)}`;
}

/**
 * Ficha técnica: datos del título, idiomas de audio, subtítulos y audiodescripción (la
 * accesibilidad se ve antes de dar play). Solo texto, en dos columnas: va dentro del bloque
 * "Acerca de" de la ficha.
 */
export function TechSheet({ title, locale }: { title: Title; locale: Locale }) {
  const { languages } = title;
  const t = copy[locale];
  const rows: [string, string][] = [
    [t.type, TYPE_LABEL[locale][title.type]],
    [title.comingSoon ? t.premiere : t.release, releaseDate(title.releaseDate, locale)],
    [title.durationMinutes ? t.duration : t.seasons, duration(title, locale)],
    [
      t.genres,
      formatList(
        locale,
        title.genres.map((genre) => genreName(genre, locale)),
      ),
    ],
    [t.rating, title.maturity],
    [t.quality, title.qualities.length > 0 ? title.qualities.join(", ") : "HD"],
    [t.audio, languages.audio.length > 0 ? languageList(languages.audio, locale) : t.original],
    [
      t.subtitles,
      languages.subtitles.length > 0 ? languageList(languages.subtitles, locale) : t.none,
    ],
    [t.audioDescription, languages.audioDescription ? t.available : t.unavailable],
    [t.score, `${title.score.toFixed(1)} / 10`],
  ];
  const creators = title.cast.filter((person) => /direc|cread|guion|creat|writ/i.test(person.role));
  if (creators.length > 0) {
    rows.splice(1, 0, [
      t.creators,
      formatList(
        locale,
        creators.map((person) => person.name),
      ),
    ]);
  }

  return (
    <section aria-labelledby="tech-sheet" className="flex flex-col gap-3">
      <h3 id="tech-sheet" className="eyebrow text-text-secondary">
        {t.heading}
      </h3>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 tv:grid-cols-3 desktop:grid-cols-3">
        {rows.map(([term, value]) => (
          <div key={term} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-caption text-text-secondary">{term}</dt>
            <dd className="text-body text-text-primary">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
