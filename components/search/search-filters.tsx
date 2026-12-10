"use client";

import { X } from "lucide-react";

import { useCopy } from "@/components/i18n/locale-provider";
import { useTvFocusable } from "@/components/tv";
import { Chip, type ChipProps } from "@/components/ui";
import type { TitleType } from "@/lib/content/types";
import { defineCopy } from "@/lib/i18n/copy";
import type { SearchFilters } from "@/lib/search/types";

export interface FilterOptions {
  genres: readonly { id: string; name: string }[];
  /** Idiomas de audio presentes en el catálogo, con su nombre visible. */
  languages: readonly { code: string; name: string }[];
  decades: readonly number[];
}

const TYPES: readonly { value: TitleType | undefined; key: "all" | "movie" | "series" }[] = [
  { value: undefined, key: "all" },
  { value: "movie", key: "movie" },
  { value: "series", key: "series" },
];

const copy = defineCopy({
  es: {
    types: { all: "Todo", movie: "Películas", series: "Series" },
    type: "Tipo",
    clear: "Limpiar filtros",
    genre: "Género",
    decade: "Década",
    audio: "Audio",
  },
  en: {
    types: { all: "All", movie: "Movies", series: "Series" },
    type: "Type",
    clear: "Clear filters",
    genre: "Genre",
    decade: "Decade",
    audio: "Audio",
  },
});

/** Chip que también se recorre con el control remoto. */
function FilterChip({ focusKey, ...props }: ChipProps & { focusKey: string }) {
  const { ref } = useTvFocusable<HTMLButtonElement>({ focusKey });
  return <Chip ref={ref} {...props} />;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      data-focus-row
      className="-mx-(--page-inset) flex [scrollbar-width:none] items-center gap-2 overflow-x-auto px-(--page-inset) py-1 *:shrink-0 *:whitespace-nowrap tv:mx-0 tv:flex-wrap tv:px-0 desktop:mx-0 desktop:flex-wrap desktop:px-0"
    >
      <span className="shrink-0 pr-1 text-caption text-text-secondary">{label}</span>
      {children}
    </div>
  );
}

/** Filtros por tipo, género, década e idioma de audio. Tocar el activo lo quita. */
export function SearchFiltersBar({
  filters,
  options,
  onChange,
}: {
  filters: SearchFilters;
  options: FilterOptions;
  onChange: (next: SearchFilters) => void;
}) {
  const active = Boolean(filters.genre || filters.type || filters.decade || filters.audio);
  const t = useCopy(copy);
  return (
    <div className="flex flex-col gap-2">
      <Row label={t.type}>
        {TYPES.map((type) => (
          <FilterChip
            key={type.key}
            focusKey={`filters:type:${type.value ?? "all"}`}
            selected={filters.type === type.value}
            onClick={() => onChange({ ...filters, type: type.value })}
          >
            {t.types[type.key]}
          </FilterChip>
        ))}
        {active && (
          <FilterChip
            focusKey="filters:clear"
            icon={<X aria-hidden />}
            onClick={() => onChange({})}
            className="ml-auto"
          >
            {t.clear}
          </FilterChip>
        )}
      </Row>
      <Row label={t.genre}>
        {options.genres.map((genre) => (
          <FilterChip
            key={genre.id}
            focusKey={`filters:genre:${genre.id}`}
            selected={filters.genre === genre.id}
            onSelectedChange={(selected) =>
              onChange({ ...filters, genre: selected ? genre.id : undefined })
            }
          >
            {genre.name}
          </FilterChip>
        ))}
      </Row>
      <Row label={t.decade}>
        {options.decades.map((decade) => (
          <FilterChip
            key={decade}
            focusKey={`filters:decade:${decade}`}
            selected={filters.decade === decade}
            onSelectedChange={(selected) =>
              onChange({ ...filters, decade: selected ? decade : undefined })
            }
          >
            {`${decade}s`}
          </FilterChip>
        ))}
      </Row>
      {options.languages.length > 1 && (
        <Row label={t.audio}>
          {options.languages.map((language) => (
            <FilterChip
              key={language.code}
              focusKey={`filters:audio:${language.code}`}
              selected={filters.audio === language.code}
              onSelectedChange={(selected) =>
                onChange({ ...filters, audio: selected ? language.code : undefined })
              }
            >
              {language.name}
            </FilterChip>
          ))}
        </Row>
      )}
    </div>
  );
}
