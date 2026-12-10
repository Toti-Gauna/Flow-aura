"use client";

import { ArrowDown, ArrowUp, Bookmark, GripVertical, Search, Trash2 } from "lucide-react";
import { AnimatePresence, LayoutGroup, Reorder, useDragControls } from "motion/react";
import Image from "next/image";
import { useMemo, useState, useSyncExternalStore } from "react";

import { Link } from "@/components/i18n/link";
import { useCopy, useLocale } from "@/components/i18n/locale-provider";
import { TYPE_LABEL } from "@/components/media/format";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, FocusableLink, useTvFocusable } from "@/components/tv";
import { buttonVariants, Chip, EmptyState, useToast } from "@/components/ui";
import { auraPlaceholder, auraStyle } from "@/lib/aura";
import type { TitleSummary, TitleType } from "@/lib/content/types";
import { defineCopy } from "@/lib/i18n/copy";
import { plural } from "@/lib/i18n/format";
import {
  mergeOrder,
  moveInLibrary,
  rememberedTitle,
  reorderLibrary,
  toggleInLibrary,
  useLibraryList,
} from "@/lib/library/store";
import { cn } from "@/lib/utils/cn";

type Filter = "all" | Exclude<TitleType, "special">;

const FILTERS: readonly Filter[] = ["all", "movie", "series"];

const copy = defineCopy({
  es: {
    filters: { all: "Todo", movie: "Películas", series: "Series" },
    emptyTitle: "Tu lista está vacía",
    emptyText: "Tocá “Mi Lista” en cualquier título para guardarlo y verlo cuando quieras.",
    explore: "Explorar el catálogo",
    moved: (name: string, position: number, total: number) =>
      `${name}: posición ${position} de ${total}`,
    removed: "Quitado de Mi Lista",
    undo: "Deshacer",
    readd: (name: string) => `Volver a agregar ${name}`,
    filterBy: "Filtrar por tipo",
    count: { one: "título", other: "títulos" },
    dragHint: "Arrastrá para ordenar",
    noMovies: "No guardaste películas",
    noSeries: "No guardaste series",
    changeFilter: "Cambiá el filtro para ver el resto de tu lista.",
    ordered: "Mi Lista, en orden",
    reorderable: "elemento reordenable",
    itemLabel: (name: string, position: number, total: number) =>
      `${name}, ${position} de ${total}. Espacio para mover con las flechas.`,
    up: (name: string) => `Subir ${name}`,
    down: (name: string) => `Bajar ${name}`,
    remove: (name: string) => `Quitar ${name} de Mi Lista`,
  },
  en: {
    filters: { all: "All", movie: "Movies", series: "Series" },
    emptyTitle: "Your list is empty",
    emptyText: "Tap “My List” on any title to save it and watch it whenever you like.",
    explore: "Browse the catalog",
    moved: (name: string, position: number, total: number) =>
      `${name}: position ${position} of ${total}`,
    removed: "Removed from My List",
    undo: "Undo",
    readd: (name: string) => `Add ${name} back`,
    filterBy: "Filter by type",
    count: { one: "title", other: "titles" },
    dragHint: "Drag to reorder",
    noMovies: "You haven't saved any movies",
    noSeries: "You haven't saved any series",
    changeFilter: "Change the filter to see the rest of your list.",
    ordered: "My List, in order",
    reorderable: "reorderable item",
    itemLabel: (name: string, position: number, total: number) =>
      `${name}, ${position} of ${total}. Press Space to move it with the arrow keys.`,
    up: (name: string) => `Move ${name} up`,
    down: (name: string) => `Move ${name} down`,
    remove: (name: string) => `Remove ${name} from My List`,
  },
});

const noopSubscribe = () => () => {};

/**
 * Mi Lista: lo guardado en este dispositivo, en el orden que elijas. Se reordena arrastrando
 * la manija (mouse o touch), con el teclado (Espacio agarra, flechas mueven, Escape
 * cancela) o con los botones subir y bajar (TV).
 */
export function MyList({ catalog }: { catalog: readonly TitleSummary[] }) {
  const slugs = useLibraryList("myList");
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const [filter, setFilter] = useState<Filter>("all");
  const [announcement, setAnnouncement] = useState("");
  const reduce = usePrefersReducedMotion();
  const toast = useToast();
  const t = useCopy(copy);
  const locale = useLocale();

  const bySlug = useMemo(() => new Map(catalog.map((title) => [title.slug, title])), [catalog]);
  const titles = useMemo(
    () =>
      slugs.flatMap((slug) => {
        const title = rememberedTitle(slug) ?? bySlug.get(slug);
        return title ? [title] : [];
      }),
    [slugs, bySlug],
  );
  const visible = titles.filter((title) => filter === "all" || title.type === filter);
  const visibleSlugs = visible.map((title) => title.slug);
  const byVisibleSlug = new Map(visible.map((title) => [title.slug, title]));

  if (!hydrated) {
    return (
      <div aria-hidden className="grid gap-3 tv:grid-cols-3 desktop:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-36 animate-pulse rounded-2xl bg-surface-2" />
        ))}
      </div>
    );
  }

  if (titles.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title={t.emptyTitle}
        description={t.emptyText}
        action={
          <FocusableLink
            href="/search"
            focusKey="my-list:explore"
            initialFocus
            className={buttonVariants({ variant: "primary" })}
          >
            <Search aria-hidden />
            {t.explore}
          </FocusableLink>
        }
      />
    );
  }

  const move = (slug: string, offset: number) => {
    const index = visibleSlugs.indexOf(slug);
    const target = index + offset;
    if (target < 0 || target >= visibleSlugs.length) return;
    const neighbour = visibleSlugs[target]!;
    // Con un filtro activo, se intercambia con el vecino visible (no con uno oculto).
    const fullOffset = slugs.indexOf(neighbour) - slugs.indexOf(slug);
    moveInLibrary("myList", slug, fullOffset);
    const name = byVisibleSlug.get(slug)?.name ?? slug;
    setAnnouncement(t.moved(name, target + 1, visibleSlugs.length));
  };

  const remove = (title: TitleSummary) => {
    toggleInLibrary("myList", title.slug);
    toast({
      title: t.removed,
      description: title.name,
      tone: "neutral",
      duration: 4000,
      action: {
        label: t.undo,
        altText: t.readd(title.name),
        onAction: () => toggleInLibrary("myList", title.slug, title),
      },
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label={t.filterBy} data-focus-row className="flex gap-2">
          {FILTERS.map((option) => (
            <FilterChip
              key={option}
              focusKey={`my-list:filter:${option}`}
              selected={filter === option}
              onClick={() => setFilter(option)}
            >
              {t.filters[option]}
            </FilterChip>
          ))}
        </div>
        <p className="ml-auto text-caption text-text-secondary">
          {titles.length} {plural(locale, titles.length, t.count)} · {t.dragHint}
        </p>
      </div>
      <p aria-live="assertive" className="sr-only">
        {announcement}
      </p>
      {visible.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title={filter === "movie" ? t.noMovies : t.noSeries}
          description={t.changeFilter}
        />
      ) : (
        <LayoutGroup>
          <Reorder.Group
            axis="xy"
            values={visibleSlugs}
            onReorder={(order: string[]) => reorderLibrary("myList", mergeOrder(slugs, order))}
            aria-label={t.ordered}
            className="grid gap-3 tv:grid-cols-3 tv:gap-5 desktop:grid-cols-2"
          >
            <AnimatePresence initial={false} mode="popLayout">
              {visible.map((title, index) => (
                <ListItem
                  key={title.slug}
                  title={title}
                  position={index + 1}
                  total={visible.length}
                  reduce={reduce}
                  onMove={(offset) => move(title.slug, offset)}
                  onRemove={() => remove(title)}
                />
              ))}
            </AnimatePresence>
          </Reorder.Group>
        </LayoutGroup>
      )}
    </div>
  );
}

function FilterChip({
  focusKey,
  ...props
}: React.ComponentProps<typeof Chip> & { focusKey: string }) {
  const { ref } = useTvFocusable<HTMLButtonElement>({ focusKey });
  return <Chip ref={ref} {...props} />;
}

function ListItem({
  title,
  position,
  total,
  reduce,
  onMove,
  onRemove,
}: {
  title: TitleSummary;
  position: number;
  total: number;
  reduce: boolean;
  onMove: (offset: number) => void;
  onRemove: () => void;
}) {
  const controls = useDragControls();
  const t = useCopy(copy);
  const locale = useLocale();
  const [dragging, setDragging] = useState(false);
  const href = `/title/${title.slug}`;
  return (
    <Reorder.Item
      value={title.slug}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: dragging && !reduce ? 1.03 : 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
      aria-roledescription={t.reorderable}
      aria-label={t.itemLabel(title.name, position, total)}
      style={auraStyle(title.palette)}
      data-dragging={dragging || undefined}
      className="group/item relative flex items-center gap-4 rounded-2xl border border-white/10 bg-surface-1/80 p-3 ring-aura-1 transition-shadow outline-none focus-visible:ring-2 data-dragging:z-10 data-dragging:shadow-glow-md data-dragging:ring-2"
    >
      <span
        aria-hidden
        onPointerDown={(event) => {
          event.preventDefault();
          controls.start(event);
        }}
        className="grid h-20 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-text-secondary hover:bg-white/8 hover:text-text-primary active:cursor-grabbing tv:hidden"
      >
        <GripVertical className="size-5" />
      </span>
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        className="relative aspect-[2/3] w-20 shrink-0 overflow-hidden rounded-lg bg-surface-2 tv:w-24"
      >
        <Image
          src={title.images.poster}
          alt=""
          fill
          sizes="96px"
          placeholder={auraPlaceholder(title.palette)}
          className="object-cover"
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-caption text-aura-1 tabular-nums">#{position}</span>
        <FocusableLink
          href={href}
          focusKey={`my-list:${title.slug}`}
          initialFocus={position === 1}
          className="truncate rounded-sm text-lead font-semibold text-text-primary hover:text-aura-1 data-[focused=true]:text-aura-1"
        >
          {title.name}
        </FocusableLink>
        <span className="text-caption text-text-secondary">
          {[TYPE_LABEL[locale][title.type], String(title.year), title.maturity].join(" · ")}
        </span>
      </div>
      <div className="flex shrink-0 flex-col gap-1 desktop:flex-row">
        <ItemButton
          focusKey={`my-list:${title.slug}:up`}
          label={t.up(title.name)}
          disabled={position === 1}
          onClick={() => onMove(-1)}
        >
          <ArrowUp aria-hidden className="size-4" />
        </ItemButton>
        <ItemButton
          focusKey={`my-list:${title.slug}:down`}
          label={t.down(title.name)}
          disabled={position === total}
          onClick={() => onMove(1)}
        >
          <ArrowDown aria-hidden className="size-4" />
        </ItemButton>
        <ItemButton
          focusKey={`my-list:${title.slug}:remove`}
          label={t.remove(title.name)}
          onClick={onRemove}
        >
          <Trash2 aria-hidden className="size-4" />
        </ItemButton>
      </div>
    </Reorder.Item>
  );
}

function ItemButton({
  focusKey,
  label,
  disabled,
  onClick,
  children,
}: {
  focusKey: string;
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <FocusableButton
      focusKey={focusKey}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-9 place-items-center rounded-full text-text-secondary transition-colors hover:bg-white/10 hover:text-text-primary disabled:opacity-30",
        "data-[focused=true]:bg-aura-1 data-[focused=true]:text-bg tv:size-11",
      )}
    >
      {children}
    </FocusableButton>
  );
}
