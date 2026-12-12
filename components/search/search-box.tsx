"use client";

import { Clapperboard, Mic, Search, Tag, User, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useId, useState, type KeyboardEvent } from "react";

import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { defineCopy } from "@/lib/i18n/copy";
import { LOCALE_TAGS } from "@/lib/i18n/locales";
import type { Suggestion } from "@/lib/search/types";
import { useVoiceSearch } from "@/lib/search/voice";
import { cn } from "@/lib/utils/cn";

const KIND_ICON = { title: Clapperboard, person: User, genre: Tag } as const;
const copy = defineCopy({
  es: {
    kinds: { title: "Título", person: "Elenco", genre: "Género" },
    label: "Buscar títulos, elenco o géneros",
    listening: "Te escucho…",
    placeholder: "Títulos, elenco o géneros",
    clear: "Borrar búsqueda",
    stop: "Dejar de escuchar",
    voice: "Buscar por voz",
    listeningStatus: "Escuchando",
    micError: "No se pudo usar el micrófono",
    suggestions: "Sugerencias",
  },
  en: {
    kinds: { title: "Title", person: "Cast", genre: "Genre" },
    label: "Search titles, cast or genres",
    listening: "I'm listening…",
    placeholder: "Titles, cast or genres",
    clear: "Clear search",
    stop: "Stop listening",
    voice: "Search by voice",
    listeningStatus: "Listening",
    micError: "Couldn't use the microphone",
    suggestions: "Suggestions",
  },
});

export interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  /** Enter sin sugerencia elegida: confirma la búsqueda (va a las recientes). */
  onSubmit: () => void;
  suggestions: readonly Suggestion[];
  onPick: (suggestion: Suggestion) => void;
  className?: string;
}

/**
 * Campo de búsqueda con autocompletado (patrón combobox: flechas, Enter y Escape) y
 * micrófono para buscar por voz cuando el navegador lo soporta.
 */
export function SearchBox({
  value,
  onChange,
  onSubmit,
  suggestions,
  onPick,
  className,
}: SearchBoxProps) {
  const listId = useId();
  const reduce = usePrefersReducedMotion();
  const t = useCopy(copy);
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const voice = useVoiceSearch((text, final) => {
    onChange(text);
    if (final) onSubmit();
  }, LOCALE_TAGS[locale]);
  const expanded = open && value.trim().length > 0 && suggestions.length > 0;
  const current = expanded && active >= 0 ? suggestions[active] : undefined;

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!expanded) return setOpen(true);
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      // Recorre -1 (el campo) y cada sugerencia, dando la vuelta en los extremos.
      const slots = suggestions.length + 1;
      setActive((index) => ((index + 1 + step + slots) % slots) - 1);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (current) return choose(current);
      onSubmit();
      setOpen(false);
      setActive(-1);
      return;
    }
    if (event.key === "Escape") {
      if (expanded) {
        event.preventDefault();
        setOpen(false);
        setActive(-1);
      } else if (value) {
        event.preventDefault();
        onChange("");
      }
    }
  }

  const listening = voice.state === "listening";

  function choose(suggestion: Suggestion) {
    onPick(suggestion);
    setOpen(false);
    setActive(-1);
  }

  return (
    <div className={cn("relative", className)}>
      <div
        className={cn(
          "glass flex h-14 items-center gap-3 rounded-full pr-2 pl-5 ring-aura-1 transition-shadow focus-within:shadow-glow-md focus-within:ring-2 tv:h-16",
          listening && "shadow-glow-md ring-2",
        )}
      >
        <Search aria-hidden className="size-5 shrink-0 text-text-secondary" />
        <input
          type="search"
          role="combobox"
          aria-label={t.label}
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={current ? `${listId}-${active}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          spellCheck={false}
          placeholder={listening ? t.listening : t.placeholder}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="h-full min-w-0 flex-1 bg-transparent text-lead text-text-primary outline-none placeholder:text-text-secondary focus-visible:shadow-none [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button
            type="button"
            aria-label={t.clear}
            onClick={() => onChange("")}
            className="grid size-9 place-items-center rounded-full text-text-secondary hover:bg-white/10 hover:text-text-primary"
          >
            <X aria-hidden className="size-5" />
          </button>
        )}
        {voice.supported && (
          <button
            type="button"
            aria-label={listening ? t.stop : t.voice}
            aria-pressed={listening}
            onClick={listening ? voice.stop : voice.start}
            className={cn(
              "relative grid size-10 place-items-center rounded-full text-text-secondary hover:bg-white/10 hover:text-text-primary",
              listening && "bg-aura-1 text-bg hover:bg-aura-1 hover:text-bg",
            )}
          >
            {listening && !reduce && (
              <span
                aria-hidden
                className="absolute inset-0 animate-ui-live-pulse rounded-full bg-aura-1/40"
              />
            )}
            <Mic aria-hidden className="relative size-5" />
          </button>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {listening ? t.listeningStatus : voice.state === "error" ? t.micError : ""}
      </p>
      <AnimatePresence>
        {expanded && (
          <motion.ul
            id={listId}
            role="listbox"
            aria-label={t.suggestions}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="glass-strong absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-lg p-2"
          >
            {suggestions.map((suggestion, index) => {
              const Icon = KIND_ICON[suggestion.kind];
              return (
                <li
                  key={`${suggestion.kind}:${suggestion.label}`}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => choose(suggestion)}
                  onKeyDown={(event) => event.key === "Enter" && choose(suggestion)}
                  onPointerMove={() => setActive(index)}
                  className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-body text-text-primary aria-selected:bg-white/12"
                >
                  <Icon aria-hidden className="size-4 shrink-0 text-aura-1" />
                  <span className="min-w-0 flex-1 truncate">{suggestion.label}</span>
                  <span className="text-caption text-text-secondary">
                    {t.kinds[suggestion.kind]}
                  </span>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
