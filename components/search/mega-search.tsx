"use client";

import { History, SearchX, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { useRouter, useSearchParams } from "@/components/i18n/navigation";
import { PosterCard } from "@/components/media/cards";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton } from "@/components/tv";
import { Chip, EmptyState } from "@/components/ui";
import { useDeviceTier } from "@/lib/device";
import { noteSearchResults } from "@/lib/gamification/signals";
import { defineCopy } from "@/lib/i18n/copy";
import { plural } from "@/lib/i18n/format";
import { clearLibrary, rememberSearch, useLibraryList } from "@/lib/library/store";
import { createSearchEngine } from "@/lib/search/engine";
import { filtersFromParams, searchParamsFor } from "@/lib/search/params";
import type { SearchDoc, SearchFilters, Suggestion } from "@/lib/search/types";
import { cn } from "@/lib/utils/cn";

import { GenreExplorer, type GenreTile } from "./genre-explorer";
import { SearchBox } from "./search-box";
import { SearchFiltersBar, type FilterOptions } from "./search-filters";
import { TvKeyboard } from "./tv-keyboard";

/** Espera antes de llevar lo escrito a la URL (no se reescribe en cada tecla). */
const URL_DEBOUNCE_MS = 300;

export interface MegaSearchProps {
  docs: readonly SearchDoc[];
  genres: readonly GenreTile[];
  options: FilterOptions;
}

/**
 * Buscador: resultados al instante mientras se escribe (sin servidor, sobre el índice que se
 * arma en el build), sugerencias, búsquedas recientes, filtros, voz y teclado en pantalla en
 * TV. La URL refleja la búsqueda, así se puede compartir o volver atrás.
 */
const copy = defineCopy({
  es: {
    none: "Sin resultados",
    moreThan: (count: number) => `Más de ${count}`,
    results: { one: "resultado", other: "resultados" },
    search: "Buscar",
    typeHint: "Buscá con el teclado",
    recent: "Búsquedas recientes",
    clear: "Borrar",
    notFound: (query: string) => `No encontramos “${query}”`,
    nothing: "Nada con estos filtros",
    tryAgain: "Probá con otro título, un nombre del elenco o sacá algún filtro.",
  },
  en: {
    none: "No results",
    moreThan: (count: number) => `More than ${count}`,
    results: { one: "result", other: "results" },
    search: "Search",
    typeHint: "Type with the keyboard",
    recent: "Recent searches",
    clear: "Clear",
    notFound: (query: string) => `We couldn't find “${query}”`,
    nothing: "Nothing matches these filters",
    tryAgain: "Try another title, a cast member's name, or remove a filter.",
  },
});

export function MegaSearch({ docs, genres, options }: MegaSearchProps) {
  const params = useSearchParams();
  const router = useRouter();
  const tv = useDeviceTier() === "tv";
  const reduce = usePrefersReducedMotion();
  const t = useCopy(copy);
  const locale = useLocale();

  const urlQuery = params.get("q") ?? "";
  const filters = useMemo(() => filtersFromParams(params), [params]);

  // Lo escrito vive en el estado y llega a la URL con una pausa. Si la URL cambia por otro
  // lado (el mega-menú, atrás del navegador), manda la URL.
  const [text, setText] = useState(urlQuery);
  const [written, setWritten] = useState(urlQuery);
  const [seenUrl, setSeenUrl] = useState(urlQuery);
  if (urlQuery !== seenUrl) {
    setSeenUrl(urlQuery);
    if (urlQuery !== written) {
      setText(urlQuery);
      setWritten(urlQuery);
    }
  }

  useEffect(() => {
    if (text === written) return;
    const timer = setTimeout(() => {
      setWritten(text);
      window.history.replaceState(null, "", searchParamsFor(text, filters));
    }, URL_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, written, filters]);

  const setFilters = (next: SearchFilters) => {
    setWritten(text);
    window.history.replaceState(null, "", searchParamsFor(text, next));
  };

  const genreNames = useMemo(
    () => Object.fromEntries(options.genres.map((genre) => [genre.id, genre.name])),
    [options.genres],
  );
  const engine = useMemo(() => createSearchEngine(docs, genreNames), [docs, genreNames]);
  const query = useDeferredValue(text);
  const results = useMemo(() => engine.search(query, filters), [engine, query, filters]);
  const suggestions = useMemo(() => engine.suggest(text), [engine, text]);

  const recents = useLibraryList("recentSearches");
  const searching = Boolean(
    query.trim() || filters.genre || filters.type || filters.decade || filters.audio,
  );

  // Lo que mostró la búsqueda: empezar uno de esos títulos cumple la misión "Detective".
  useEffect(() => {
    if (searching) noteSearchResults(results.slice(0, 24).map((hit) => hit.doc.slug));
  }, [searching, results]);

  const remember = () => {
    if (text.trim()) rememberSearch(text);
  };

  const pick = (suggestion: Suggestion) => {
    rememberSearch(suggestion.label);
    if (suggestion.kind === "title" && suggestion.slug) {
      noteSearchResults([suggestion.slug]);
      router.push(`/title/${suggestion.slug}`);
    } else if (suggestion.kind === "genre" && suggestion.slug) {
      setText("");
      setWritten("");
      window.history.replaceState(null, "", searchParamsFor("", { genre: suggestion.slug }));
    } else {
      setText(suggestion.label);
    }
  };

  const summary = searching
    ? results.length === 0
      ? t.none
      : `${results.length === 60 ? t.moreThan(60) : results.length} ${plural(locale, results.length, t.results)}`
    : "";

  return (
    <div
      className={cn(
        "flex flex-col gap-6 px-(--page-inset) pt-4 tv:px-0 tv:pt-0 desktop:pt-10",
        tv && "grid grid-cols-[26rem_minmax(0,1fr)] items-start gap-10",
      )}
    >
      <h1 className="sr-only">{t.search}</h1>
      {tv ? (
        <div className="sticky top-(--safe-y) flex flex-col gap-4">
          <p
            aria-live="polite"
            className="glass flex h-16 items-center rounded-full px-6 text-lead text-text-primary"
          >
            {text || <span className="text-text-secondary">{t.typeHint}</span>}
          </p>
          <TvKeyboard value={text} onChange={setText} />
        </div>
      ) : (
        <SearchBox
          value={text}
          onChange={setText}
          onSubmit={remember}
          suggestions={suggestions}
          onPick={pick}
          className="mx-auto w-full max-w-3xl"
        />
      )}

      <div className="flex min-w-0 flex-col gap-6">
        <SearchFiltersBar filters={filters} options={options} onChange={setFilters} />

        <p
          aria-live="polite"
          className={cn("text-caption text-text-secondary", !summary && "sr-only")}
        >
          {summary}
        </p>

        {!searching ? (
          <>
            {recents.length > 0 && (
              <section aria-labelledby="recent-searches" className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <h2 id="recent-searches" className="section-title text-text-primary">
                    {t.recent}
                  </h2>
                  <FocusableButton
                    focusKey="recents:clear"
                    onClick={() => clearLibrary("recentSearches")}
                    className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-caption font-medium text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary data-[focused=true]:bg-white/12"
                  >
                    <X aria-hidden className="size-4" />
                    {t.clear}
                  </FocusableButton>
                </div>
                <ul data-focus-row className="flex flex-wrap gap-2">
                  {recents.map((recent) => (
                    <li key={recent}>
                      <Chip icon={<History aria-hidden />} onClick={() => setText(recent)}>
                        {recent}
                      </Chip>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <GenreExplorer
              genres={genres}
              onSelect={(genre) => setFilters({ ...filters, genre })}
            />
          </>
        ) : results.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={query.trim() ? t.notFound(query.trim()) : t.nothing}
            description={t.tryAgain}
          />
        ) : (
          <ul
            onClickCapture={remember}
            className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-x-3 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] tv:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] tv:gap-x-6 tv:gap-y-10"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {results.map((hit, index) => (
                <motion.li
                  key={hit.doc.slug}
                  layout={!reduce}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                  transition={{ duration: reduce ? 0.1 : 0.2 }}
                >
                  <PosterCard
                    title={hit.doc}
                    focusKey={`results:${hit.doc.slug}`}
                    fluid
                    preload={index < 12}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </div>
  );
}
