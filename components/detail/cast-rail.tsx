"use client";

import { Rail } from "@/components/media/rail";
import { FocusableLink } from "@/components/tv";
import { Avatar } from "@/components/ui";
import type { Person } from "@/lib/content/types";

/** Elenco del título: cada persona lleva a la búsqueda con su nombre. */
export function CastRail({ cast }: { cast: readonly Person[] }) {
  if (cast.length === 0) return null;
  return (
    <Rail
      id="cast"
      title="Elenco"
      items={cast}
      getKey={(person) => `${person.name}:${person.role}`}
      estimateWidth={152}
      renderItem={(person) => <PersonCard person={person} />}
    />
  );
}

export function PersonCard({ person }: { person: Person }) {
  return (
    <FocusableLink
      href={`/search?q=${encodeURIComponent(person.name)}`}
      focusKey={`cast:${person.name}`}
      aria-label={`${person.name}, ${person.role}. Buscar sus títulos`}
      className="group/person flex w-32 flex-col items-center gap-2 rounded-lg p-2 text-center outline-none tv:w-40"
    >
      <Avatar
        name={person.name}
        size="lg"
        className="transition-[box-shadow,transform] duration-200 group-hover/person:scale-105 group-focus-visible/person:shadow-glow-md group-focus-visible/person:ring-2 group-focus-visible/person:ring-aura-1 group-data-[focused=true]/person:scale-110 group-data-[focused=true]/person:shadow-glow-md group-data-[focused=true]/person:ring-2 group-data-[focused=true]/person:ring-aura-1 motion-reduce:transition-none tv:size-24"
      />
      <span className="line-clamp-2 text-body font-medium text-text-primary">{person.name}</span>
      <span className="line-clamp-1 text-caption text-text-secondary">{person.role}</span>
    </FocusableLink>
  );
}
