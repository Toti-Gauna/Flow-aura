"use client";

import { ChevronDown, Clapperboard, Smile, Tv } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";

import { Link } from "@/components/i18n/link";
import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { GENRES, genreName } from "@/lib/content/mock/genres";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

/** Pausa antes de abrir o cerrar con el mouse (evita aperturas al pasar de largo). */
const HOVER_DELAY_MS = 140;

const SHORTCUTS = [
  { href: "/search?type=movie", key: "movies", icon: Clapperboard },
  { href: "/search?type=series", key: "series", icon: Tv },
  { href: "/kids", key: "kids", icon: Smile },
] as const;

const copy = defineCopy({
  es: {
    categories: "Categorías",
    genres: "Géneros",
    shortcuts: "Atajos",
    explore: "Explorar",
    movies: "Películas",
    series: "Series",
    kids: "Kids",
  },
  en: {
    categories: "Categories",
    genres: "Genres",
    shortcuts: "Shortcuts",
    explore: "Explore",
    movies: "Movies",
    series: "Series",
    kids: "Kids",
  },
});

/**
 * Mega-menú de categorías (desktop): géneros y atajos que abren la búsqueda filtrada. Patrón
 * de divulgación: el botón abre el panel con click, Enter o hover; Escape lo cierra y
 * devuelve el foco al botón.
 */
export function CategoriesMenu() {
  const [open, setOpen] = useState(false);
  const t = useCopy(copy);
  const locale = useLocale();
  const panelId = useId();
  const reduce = usePrefersReducedMotion();
  const root = useRef<HTMLLIElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const schedule = (next: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), HOVER_DELAY_MS);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <li
      ref={root}
      onPointerEnter={(event) => event.pointerType === "mouse" && schedule(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && schedule(false)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          if (timer.current) clearTimeout(timer.current);
          setOpen((value) => !value);
        }}
        className={cn(
          "flex items-center gap-2 rounded-full px-4 py-2 text-body text-text-secondary",
          "transition-colors duration-(--duration-fast) hover:text-text-primary",
          "aria-expanded:bg-white/8 aria-expanded:text-text-primary",
        )}
      >
        {t.categories}
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 transition-transform duration-(--duration-fast)",
            open && "rotate-180",
          )}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.16 }}
            className="glass absolute inset-x-(--page-inset) top-full mt-2 grid grid-cols-[minmax(0,1fr)_14rem] gap-8 rounded-2xl p-6 shadow-xl"
          >
            <nav aria-label={t.genres}>
              <p className="mb-3 text-caption font-medium tracking-wide text-text-secondary uppercase">
                {t.genres}
              </p>
              <ul className="grid grid-cols-3 gap-1 xl:grid-cols-5">
                {GENRES.map((genre) => (
                  <li key={genre.id}>
                    <Link
                      href={`/search?genre=${genre.id}`}
                      onClick={() => setOpen(false)}
                      className="block rounded-lg px-3 py-2 text-body text-text-primary transition-colors hover:bg-white/8 hover:text-aura-1"
                    >
                      {genreName(genre.id, locale)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label={t.shortcuts} className="border-l border-white/10 pl-6">
              <p className="mb-3 text-caption font-medium tracking-wide text-text-secondary uppercase">
                {t.explore}
              </p>
              <ul className="flex flex-col gap-1">
                {SHORTCUTS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-lg px-3 py-2 text-body text-text-primary transition-colors hover:bg-white/8 hover:text-aura-1"
                    >
                      <item.icon aria-hidden className="size-4 text-aura-1" />
                      {t[item.key]}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
