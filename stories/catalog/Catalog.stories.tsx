import { useState, type ReactNode } from "react";
import { expect, userEvent, waitFor } from "storybook/test";

import { AuraScope } from "@/components/aura";
import { EpisodeList } from "@/components/detail/episode-list";
import { Reactions } from "@/components/detail/reactions";
import { RelatedAchievements } from "@/components/detail/related-achievements";
import { Mascot } from "@/components/kids/mascot";
import { GenreExplorer } from "@/components/search/genre-explorer";
import { SearchBox } from "@/components/search/search-box";
import { TvKeyboard } from "@/components/search/tv-keyboard";
import { catalog } from "@/lib/content/mock/catalog";
import { GENRES } from "@/lib/content/mock/genres";
import { relatedAchievements } from "@/lib/gamification/related";
import { createSearchEngine } from "@/lib/search";
import type { SearchDoc } from "@/lib/search";

import preview from "../../.storybook/preview";

/**
 * Piezas de la fase 6: ficha del título (episodios, reacciones, logros), búsqueda (campo con
 * sugerencias, teclado de TV, géneros 3D) y la mascota de Kids.
 */
const meta = preview.meta({
  title: "Catálogo/Ficha, búsqueda y Kids",
  parameters: {
    layout: "fullscreen",
    nextjs: { appDirectory: true, navigation: { pathname: "/search" } },
  },
  decorators: [
    (Story) => (
      <AuraScope className="min-h-dvh p-(--page-inset) [--page-inset:1.5rem] [--rail-inset:var(--page-inset)]">
        <Story />
      </AuraScope>
    ),
  ],
});

export default meta;

const base = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`;
const entries = catalog().map((entry) => ({
  ...entry,
  title: {
    ...entry.title,
    images: {
      ...entry.title.images,
      poster: base(entry.title.images.poster),
      backdrop: base(entry.title.images.backdrop),
    },
  },
}));
const series = entries.find((entry) => entry.title.type === "series" && entry.seasons.length > 1)!;
const genreNames = Object.fromEntries(GENRES.map((genre) => [genre.id, genre.name]));
const docs: SearchDoc[] = entries.map(({ title }) => ({
  ...title,
  people: title.cast.map((person) => person.name),
  audio: title.languages.audio,
}));
const engine = createSearchEngine(docs, genreNames);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-caption tracking-wide text-text-secondary uppercase">{title}</h2>
      {children}
    </section>
  );
}

export const Episodios = meta.story({
  render: () => (
    <EpisodeList
      slug={series.title.slug}
      seasons={series.seasons}
      watching={{
        episode: { season: 1, number: 3, name: "x" },
        durationMinutes: 50,
        positionMinutes: 20,
      }}
      backdrop={series.title.images.backdrop}
      palette={series.title.palette}
    />
  ),
  play: async ({ canvas }) => {
    const second = canvas.getByRole("button", { name: series.seasons[1]!.name });
    await userEvent.click(second);
    await waitFor(() => expect(second).toHaveAttribute("aria-pressed", "true"));
  },
});

export const ReaccionesYLogros = meta.story({
  render: () => (
    <div className="flex max-w-3xl flex-col gap-8">
      <Section title="Reacciones">
        <Reactions slug={series.title.slug} name={series.title.name} />
      </Section>
      <RelatedAchievements achievements={relatedAchievements(series.title)} locale="es" />
    </div>
  ),
  play: async ({ canvas }) => {
    const like = canvas.getByRole("button", { name: /^Me gusta/ });
    await userEvent.click(like);
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(like);
  },
});

function SearchDemo() {
  const [value, setValue] = useState("");
  const count = value ? engine.search(value).length : 0;
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <SearchBox
        value={value}
        onChange={setValue}
        onSubmit={() => undefined}
        suggestions={engine.suggest(value)}
        onPick={(suggestion) => setValue(suggestion.label)}
      />
      <p className="text-caption text-text-secondary">
        {value
          ? `${count} ${count === 1 ? "resultado" : "resultados"}`
          : "Escribí un título o un nombre"}
      </p>
    </div>
  );
}

export const Buscador = meta.story({
  render: () => <SearchDemo />,
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole("combobox"), "distrto");
    await expect(await canvas.findByRole("option", { name: /Distrito/ })).toBeVisible();
  },
});

function KeyboardDemo() {
  const [value, setValue] = useState("");
  return (
    <div className="flex flex-col gap-4">
      <p className="glass flex h-14 w-[26rem] items-center rounded-full px-6 text-lead">
        {value || "Buscá con el teclado"}
      </p>
      <TvKeyboard value={value} onChange={setValue} />
    </div>
  );
}

export const TecladoDeTv = meta.story({ render: () => <KeyboardDemo /> });

export const ExplorarPorGenero = meta.story({
  render: () => (
    <GenreExplorer
      genres={GENRES.slice(0, 8).map((genre) => {
        const matches = entries.filter((entry) => entry.title.genres.includes(genre.id));
        const top = matches[0]?.title ?? series.title;
        return {
          id: genre.id,
          name: genre.name,
          image: top.images.backdrop,
          palette: top.palette,
          count: matches.length,
        };
      })}
      onSelect={() => undefined}
    />
  ),
});

export const MascotaDeKids = meta.story({
  render: () => (
    <div className="rounded-[2rem] bg-[linear-gradient(180deg,#4b1d8f,#120a2a)] p-10">
      <Mascot />
    </div>
  ),
  play: async ({ canvas }) => {
    const before = canvas.getByRole("paragraph").textContent;
    await userEvent.click(canvas.getByRole("button", { name: /^Auri/ }));
    await waitFor(() => expect(canvas.getByRole("paragraph").textContent).not.toBe(before));
  },
});
