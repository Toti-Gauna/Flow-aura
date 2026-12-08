import { TYPE_LABEL } from "@/components/media/format";
import { languageList } from "@/lib/content/languages";
import { genreName } from "@/lib/content/mock/genres";
import type { Title } from "@/lib/content/types";

const dateFormat = new Intl.DateTimeFormat("es-AR", { dateStyle: "long", timeZone: "UTC" });

function releaseDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? iso : dateFormat.format(date);
}

function duration(title: Title): string {
  if (title.durationMinutes) {
    const hours = Math.floor(title.durationMinutes / 60);
    const minutes = title.durationMinutes % 60;
    return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
  }
  return `${title.seasonCount} ${title.seasonCount === 1 ? "temporada" : "temporadas"}`;
}

/**
 * Ficha técnica: datos del título, idiomas de audio, subtítulos y audiodescripción (la
 * accesibilidad se ve antes de dar play).
 */
export function TechSheet({ title }: { title: Title }) {
  const { languages } = title;
  const rows: [string, string][] = [
    ["Tipo", TYPE_LABEL[title.type]],
    [title.comingSoon ? "Estreno" : "Lanzamiento", releaseDate(title.releaseDate)],
    [title.durationMinutes ? "Duración" : "Temporadas", duration(title)],
    ["Géneros", title.genres.map(genreName).join(", ")],
    ["Clasificación", title.maturity],
    ["Calidad", title.qualities.length > 0 ? title.qualities.join(", ") : "HD"],
    ["Audio", languages.audio.length > 0 ? languageList(languages.audio) : "Original"],
    [
      "Subtítulos",
      languages.subtitles.length > 0 ? languageList(languages.subtitles) : "No disponibles",
    ],
    ["Audiodescripción", languages.audioDescription ? "Disponible" : "No disponible"],
    ["Puntaje del público", `${title.score.toFixed(1)} / 10`],
  ];
  const creators = title.cast.filter((person) => /direc|cread|guion/i.test(person.role));
  if (creators.length > 0) {
    rows.splice(1, 0, ["Dirección y creación", creators.map((person) => person.name).join(", ")]);
  }

  return (
    <section aria-labelledby="tech-sheet" className="flex flex-col gap-4">
      <h2 id="tech-sheet" className="font-display text-title text-text-primary">
        Ficha técnica
      </h2>
      <dl className="grid gap-x-8 gap-y-3 desktop:grid-cols-2">
        {rows.map(([term, value]) => (
          <div key={term} className="flex flex-col gap-0.5 border-b border-white/10 pb-3">
            <dt className="text-caption text-text-secondary">{term}</dt>
            <dd className="text-body text-text-primary">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
