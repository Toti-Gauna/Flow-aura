import { Clock, Flame, Sparkles } from "lucide-react";
import { useState } from "react";

import { Chip } from "@/components/ui/chip";

import preview from "../../.storybook/preview";

const meta = preview.meta({
  title: "Design System/Chip",
  component: Chip,
  args: { children: "Ciencia ficción" },
});

export default meta;

export const Default = meta.story({});

export const Seleccionado = meta.story({ args: { selected: true } });

export const ConIcono = meta.story({ args: { icon: <Flame />, children: "Tendencias" } });

export const Deshabilitado = meta.story({ args: { disabled: true } });

const genres = ["Acción", "Drama", "Comedia", "Documentales", "Anime", "Terror"];

function GenreFilters() {
  const [selected, setSelected] = useState<string[]>(["Drama"]);
  return (
    <div role="group" aria-label="Géneros" className="flex flex-wrap gap-2">
      <Chip icon={<Sparkles />}>Para vos</Chip>
      <Chip icon={<Clock />}>Recientes</Chip>
      {genres.map((genre) => (
        <Chip
          key={genre}
          selected={selected.includes(genre)}
          onSelectedChange={(on) =>
            setSelected((list) => (on ? [...list, genre] : list.filter((g) => g !== genre)))
          }
        >
          {genre}
        </Chip>
      ))}
    </div>
  );
}

/** Filtros de género con selección múltiple. */
export const Filtros = meta.story({ render: () => <GenreFilters /> });

export const FocoTV = meta.story({
  ...Filtros.input,
  globals: { device: "tv" },
  play: async ({ userEvent }) => {
    await userEvent.tab();
  },
});
