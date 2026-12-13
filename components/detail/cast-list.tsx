"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableLink } from "@/components/tv";
import type { Person } from "@/lib/content/types";

/** Elenco del título, en texto: cada persona lleva a la búsqueda con su nombre. */
export function CastList({ cast }: { cast: readonly Person[] }) {
  const search = useLocale() === "en" ? "Search their titles" : "Buscar sus títulos";
  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-1">
      {cast.map((person) => (
        <li key={`${person.name}:${person.role}`} className="min-w-0">
          <FocusableLink
            href={`/search?q=${encodeURIComponent(person.name)}`}
            focusKey={`cast:${person.name}`}
            aria-label={`${person.name}, ${person.role}. ${search}`}
            className="group/person -mx-2 flex flex-col rounded-md px-2 py-1.5 transition-colors duration-(--duration-fast) hover:bg-white/5 data-[focused=true]:bg-white/8"
          >
            <span className="truncate text-body text-text-primary underline-offset-4 group-hover/person:underline">
              {person.name}
            </span>{" "}
            <span className="truncate text-caption text-text-secondary">{person.role}</span>
          </FocusableLink>
        </li>
      ))}
    </ul>
  );
}
