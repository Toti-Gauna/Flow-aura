"use client";

import { useVirtualizer } from "@tanstack/react-virtual";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { getImageProps } from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { preload } from "react-dom";

import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion";
import { FocusContext, useFocusable } from "@/components/tv";
import { IconButton } from "@/components/ui";
import { useDeviceTier } from "@/lib/device";
import { cn } from "@/lib/utils/cn";

import { useGenreNames } from "./catalog-context";
import { TYPE_LABEL } from "./format";
import type { PreviewItem } from "./preview/types";
import { RailContext } from "./rail-context";

export interface RailImage {
  src: string;
  sizes: string;
}

export interface RailProps<T> {
  /** Identificador estable: forma las claves de foco (`rail:<id>`, `<id>:<slug>`). */
  id: string;
  title: string;
  items: readonly T[];
  getKey: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  /** Ancho estimado de un ítem (px) antes de medirlo. */
  estimateWidth: number;
  /** Arte de la fila siguiente: se precarga cuando este rail recibe el foco (TV). */
  preloadNext?: readonly RailImage[];
  /** Acción al lado del título ("Ver todo"). */
  action?: ReactNode;
  className?: string;
}

/** Ítems de más a cada lado de la ventana: el foco siempre tiene vecinos montados. */
const OVERSCAN = 4;
/** Ancho de pantalla supuesto en el render del servidor (antes de medir). */
const SERVER_WIDTH = 1440;

/**
 * Carrusel horizontal virtualizado: solo monta los ítems visibles (más un margen), con
 * scroll-snap y arrastre nativo en mobile, flechas en desktop y foco espacial en TV (cada
 * rail recuerda su último ítem). En TV muestra junto al título los datos del ítem con foco
 * prolongado.
 */
export function Rail<T>({
  id,
  title,
  items,
  getKey,
  renderItem,
  estimateWidth,
  preloadNext,
  action,
  className,
}: RailProps<T>) {
  const tv = useDeviceTier() === "tv";
  const { ref, focusKey, hasFocusedChild } = useFocusable<HTMLElement>({
    focusKey: `rail:${id}`,
    focusable: tv,
    trackChildren: true,
    saveLastFocusedChild: true,
  });
  const titleId = `rail-${id}-title`;
  const scrollerRef = useRef<HTMLUListElement>(null);
  const [inset, setInset] = useState(0);
  const [info, setInfo] = useState<PreviewItem | null>(null);

  // El React Compiler deja este componente sin memoizar: el virtualizador cambia en cada scroll.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer<HTMLUListElement, HTMLLIElement>({
    count: items.length,
    horizontal: true,
    getScrollElement: () => scrollerRef.current,
    estimateSize: () => estimateWidth,
    getItemKey: (index) => getKey(items[index] as T),
    overscan: OVERSCAN,
    scrollMargin: inset,
    initialRect: { width: SERVER_WIDTH, height: 0 },
  });

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const measure = () => setInset(parseFloat(getComputedStyle(scroller).paddingLeft) || 0);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!hasFocusedChild) {
      setInfo(null);
      return;
    }
    preloadNext?.forEach(({ src, sizes }) => {
      const { props } = getImageProps({ src, alt: "", fill: true, sizes });
      preload(props.src, { as: "image", imageSrcSet: props.srcSet, imageSizes: props.sizes });
    });
  }, [hasFocusedChild, preloadNext]);

  const showInfo = useCallback((item: PreviewItem | null) => setInfo(item), []);
  const context = useMemo(() => ({ railId: id, showInfo }), [id, showInfo]);

  const virtualItems = virtualizer.getVirtualItems();
  const first = virtualItems[0];
  const last = virtualItems[virtualItems.length - 1];
  const before = first ? first.start - inset : 0;
  const after = last ? virtualizer.getTotalSize() - (last.end - inset) : 0;

  return (
    <FocusContext.Provider value={focusKey}>
      <RailContext.Provider value={context}>
        <section
          ref={ref}
          aria-labelledby={titleId}
          data-focus-row
          data-has-focus={hasFocusedChild || undefined}
          className={cn("group/rail relative flex flex-col gap-1 tv:gap-3", className)}
        >
          <div className="flex min-h-9 items-end gap-x-6 gap-y-1 px-(--rail-inset) tv:min-h-12">
            <h2
              id={titleId}
              className="min-w-0 section-title text-balance text-text-primary transition-colors duration-(--duration-fast) tv:shrink-0 tv:text-text-secondary tv:group-data-has-focus/rail:text-text-primary"
            >
              {title}
            </h2>
            {tv && <RailInfo item={info} />}
            {action && <div className="ml-auto">{action}</div>}
          </div>
          <div className="relative">
            <ul
              ref={scrollerRef}
              data-rail-scroller
              className="flex snap-x snap-mandatory scroll-px-(--rail-inset) [scrollbar-width:none] overflow-x-auto px-(--rail-inset) py-4 tv:-mx-8 tv:-my-4 tv:snap-none tv:overflow-x-hidden tv:px-8 tv:py-10 [&::-webkit-scrollbar]:hidden"
            >
              <li aria-hidden className="shrink-0" style={{ width: before }} />
              {virtualItems.map((virtual) => {
                const item = items[virtual.index] as T;
                return (
                  <li
                    key={virtual.key}
                    ref={virtualizer.measureElement}
                    data-index={virtual.index}
                    data-rail-item
                    className="shrink-0 snap-start pr-3 tv:pr-5 desktop:pr-4"
                  >
                    {renderItem(item, virtual.index)}
                  </li>
                );
              })}
              <li aria-hidden className="shrink-0" style={{ width: after }} />
            </ul>
            <RailArrows scrollerRef={scrollerRef} title={title} count={items.length} />
          </div>
        </section>
      </RailContext.Provider>
    </FocusContext.Provider>
  );
}

/** TV: datos del ítem con foco prolongado, al lado del título del rail. */
function RailInfo({ item }: { item: PreviewItem | null }) {
  const reduce = usePrefersReducedMotion();
  const genres = useGenreNames(item?.title.genres ?? [], 2);
  const locale = useLocale();
  return (
    <div aria-live="polite" className="min-w-0 flex-1">
      <AnimatePresence mode="wait">
        {item && (
          <motion.p
            key={item.title.slug}
            initial={{ opacity: 0, x: reduce ? 0 : -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.12 : 0.26 }}
            className="truncate text-body text-text-secondary"
          >
            <span className="font-semibold text-text-primary">{item.title.name}</span>
            {" · "}
            {item.note ??
              [
                item.title.year,
                item.title.maturity,
                TYPE_LABEL[locale][item.title.type],
                ...genres,
              ].join(" · ")}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Desktop: flechas que avanzan una página del rail (aparecen con hover o foco). */
function RailArrows({
  scrollerRef,
  title,
  count,
}: {
  scrollerRef: RefObject<HTMLUListElement | null>;
  title: string;
  count: number;
}) {
  const [edges, setEdges] = useState({ start: true, end: false });
  const en = useLocale() === "en";

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const update = () =>
      setEdges({
        start: scroller.scrollLeft <= 4,
        end: scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 4,
      });
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [scrollerRef, count]);

  const page = (direction: 1 | -1) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({ left: direction * scroller.clientWidth * 0.85, behavior: "smooth" });
  };

  const arrow =
    "absolute top-1/2 z-10 hidden -translate-y-1/2 opacity-0 transition-opacity duration-(--duration-fast) group-hover/rail:opacity-100 focus-visible:opacity-100 desktop:inline-flex";

  return (
    <>
      {!edges.start && (
        <IconButton
          label={en ? `Previous in ${title}` : `Anteriores en ${title}`}
          onClick={() => page(-1)}
          className={cn(arrow, "left-2")}
        >
          <ChevronLeft />
        </IconButton>
      )}
      {!edges.end && (
        <IconButton
          label={en ? `Next in ${title}` : `Siguientes en ${title}`}
          onClick={() => page(1)}
          className={cn(arrow, "right-2")}
        >
          <ChevronRight />
        </IconButton>
      )}
    </>
  );
}
