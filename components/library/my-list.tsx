"use client";

import { ArrowDown, ArrowUp, Bookmark, GripVertical, Search, Trash2 } from "lucide-react";
import { AnimatePresence, LayoutGroup, Reorder, useDragControls } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";

import { TYPE_LABEL } from "@/components/media/format";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusableButton, FocusableLink, useTvFocusable } from "@/components/tv";
import { buttonVariants, Chip, EmptyState, useToast } from "@/components/ui";
import { auraPlaceholder, auraStyle } from "@/lib/aura";
import type { TitleSummary, TitleType } from "@/lib/content/types";
import {
  mergeOrder,
  moveInLibrary,
  rememberedTitle,
  reorderLibrary,
  toggleInLibrary,
  useLibraryList,
} from "@/lib/library/store";
import { cn } from "@/lib/utils/cn";

type Filter = "all" | TitleType;

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: "all", label: "Todo" },
  { value: "movie", label: "Películas" },
  { value: "series", label: "Series" },
];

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
        title="Tu lista está vacía"
        description="Tocá “Mi Lista” en cualquier título para guardarlo y verlo cuando quieras."
        action={
          <FocusableLink
            href="/search"
            focusKey="my-list:explore"
            initialFocus
            className={buttonVariants({ variant: "primary" })}
          >
            <Search aria-hidden />
            Explorar el catálogo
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
    setAnnouncement(`${name}: posición ${target + 1} de ${visibleSlugs.length}`);
  };

  const remove = (title: TitleSummary) => {
    toggleInLibrary("myList", title.slug);
    toast({
      title: "Quitado de Mi Lista",
      description: title.name,
      tone: "neutral",
      duration: 4000,
      action: {
        label: "Deshacer",
        altText: `Volver a agregar ${title.name}`,
        onAction: () => toggleInLibrary("myList", title.slug, title),
      },
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Filtrar por tipo" data-focus-row className="flex gap-2">
          {FILTERS.map((option) => (
            <FilterChip
              key={option.value}
              focusKey={`my-list:filter:${option.value}`}
              selected={filter === option.value}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </FilterChip>
          ))}
        </div>
        <p className="ml-auto text-caption text-text-secondary">
          {titles.length} {titles.length === 1 ? "título" : "títulos"} · Arrastrá para ordenar
        </p>
      </div>
      <p aria-live="assertive" className="sr-only">
        {announcement}
      </p>
      {visible.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title={filter === "movie" ? "No guardaste películas" : "No guardaste series"}
          description="Cambiá el filtro para ver el resto de tu lista."
        />
      ) : (
        <LayoutGroup>
          <Reorder.Group
            axis="xy"
            values={visibleSlugs}
            onReorder={(order: string[]) => reorderLibrary("myList", mergeOrder(slugs, order))}
            aria-label="Mi Lista, en orden"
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
      aria-roledescription="elemento reordenable"
      aria-label={`${title.name}, ${position} de ${total}. Espacio para mover con las flechas.`}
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
          {[TYPE_LABEL[title.type], String(title.year), title.maturity].join(" · ")}
        </span>
      </div>
      <div className="flex shrink-0 flex-col gap-1 desktop:flex-row">
        <ItemButton
          focusKey={`my-list:${title.slug}:up`}
          label={`Subir ${title.name}`}
          disabled={position === 1}
          onClick={() => onMove(-1)}
        >
          <ArrowUp aria-hidden className="size-4" />
        </ItemButton>
        <ItemButton
          focusKey={`my-list:${title.slug}:down`}
          label={`Bajar ${title.name}`}
          disabled={position === total}
          onClick={() => onMove(1)}
        >
          <ArrowDown aria-hidden className="size-4" />
        </ItemButton>
        <ItemButton
          focusKey={`my-list:${title.slug}:remove`}
          label={`Quitar ${title.name} de Mi Lista`}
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
