import { Play, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { auraGlow, auraStyle, readableOn, type AuraPalette } from "@/lib/aura";
import { catalog } from "@/lib/content/mock/catalog";
import { CHANNELS } from "@/lib/content/mock/channels";
import { genreName } from "@/lib/content/mock/genres";

import preview from "../../.storybook/preview";

/**
 * Catálogo mock con el aura extraída de cada póster (sharp, en build: `pnpm content:art`).
 * La paleta viaja con el título; la UI solo la aplica con `auraStyle`.
 */
const meta = preview.meta({
  title: "Contenido/Catálogo y aura",
  parameters: { layout: "fullscreen" },
});

export default meta;

const titles = catalog().map((entry) => entry.title);
const slugs = titles.map((title) => title.slug);
const base = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`;

/** Arte como fondo: en Storybook no pasa por el optimizador de imágenes de Next. */
function Art({ src, label, className }: { src: string; label: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`bg-cover bg-center ${className ?? ""}`}
      style={{ backgroundImage: `url(${base(src)})` }}
    />
  );
}

function Swatches({ palette }: { palette: AuraPalette }) {
  return (
    <div className="flex gap-1">
      {palette.map((color) => (
        <span
          key={color}
          className="flex-1 rounded px-1 py-0.5 text-center font-mono text-[10px]"
          style={{ background: color, color: readableOn(color) }}
        >
          {color}
        </span>
      ))}
    </div>
  );
}

/** Los 120 pósters con su paleta: primario (AA sobre el fondo), secundario y acento. */
export const Auras = meta.story({
  render: () => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-5 bg-bg p-6">
      {titles.map((title) => (
        <figure key={title.slug} className="flex flex-col gap-2" style={auraStyle(title.palette)}>
          <Art
            src={title.images.poster}
            label={title.name}
            className="aspect-[2/3] w-full rounded-lg shadow-glow-md"
          />
          <Swatches palette={title.palette} />
          <figcaption className="truncate text-xs text-text-secondary">{title.name}</figcaption>
        </figure>
      ))}
    </div>
  ),
});

/** Ficha de un título: el aura re-tiñe botones, badges, glow y el halo del fondo. */
export const Ficha = meta.story({
  args: { slug: titles.find((title) => title.isNew)?.slug ?? slugs[0] ?? "" },
  argTypes: { slug: { control: "select", options: slugs } },
  render: (args) => <TitleHero slug={String(args.slug)} />,
});

function TitleHero({ slug }: { slug: string }) {
  const title = titles.find((t) => t.slug === slug) ?? titles[0];
  if (!title) return <p>Catálogo vacío</p>;
  return (
    <section
      className="relative min-h-[560px] overflow-hidden bg-bg"
      style={{ ...auraStyle(title.palette), backgroundImage: auraGlow(title.palette) }}
    >
      <div
        aria-hidden
        style={{ backgroundImage: `url(${base(title.images.backdrop)})` }}
        className="absolute inset-y-0 right-0 h-full w-[70%] [mask-image:linear-gradient(90deg,transparent,black_45%)] bg-cover bg-center opacity-70"
      />
      <div className="relative flex max-w-xl flex-col gap-4 p-10">
        <div className="flex flex-wrap gap-2">
          {title.isNew ? <Badge variant="new">Nuevo</Badge> : null}
          {title.qualities.map((quality) => (
            <Badge key={quality} variant="quality">
              {quality}
            </Badge>
          ))}
          <Badge variant="neutral">{title.maturity}</Badge>
        </div>
        <h2 className="text-5xl font-bold tracking-tight">{title.name}</h2>
        {title.tagline ? <p className="text-lg font-medium text-aura-1">{title.tagline}</p> : null}
        <p className="text-sm text-text-secondary">
          {title.year} · {title.genres.map((genre) => genreName(genre)).join(" · ")} ·{" "}
          {title.durationMinutes
            ? `${title.durationMinutes} min`
            : `${title.seasonCount} temporadas`}
        </p>
        <p className="leading-relaxed text-text-primary">{title.synopsis}</p>
        <div className="flex gap-3">
          <Button>
            <Play /> Reproducir
          </Button>
          <Button variant="secondary">
            <Plus /> Mi lista
          </Button>
        </div>
        <div className="w-64">
          <Swatches palette={title.palette} />
        </div>
      </div>
    </section>
  );
}

/** Logos de los 20 canales de la grilla en vivo (monogramas propios). */
export const Canales = meta.story({
  render: () => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-5 bg-bg p-6">
      {CHANNELS.map((channel) => (
        <figure key={channel.slug} className="flex flex-col items-center gap-2">
          <div
            role="img"
            aria-label={`Logo de ${channel.name}`}
            className="size-24 rounded-xl bg-cover"
            style={{
              backgroundImage: `url(${base(channel.logo)})`,
              boxShadow: `0 0 28px -6px ${channel.palette[0]}`,
            }}
          />
          <figcaption className="text-center text-xs text-text-secondary">
            {channel.number} · {channel.name}
          </figcaption>
        </figure>
      ))}
    </div>
  ),
});
