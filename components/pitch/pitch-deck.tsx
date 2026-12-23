"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { AuraLogo } from "@/components/brand/aura-logo";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { setSpatialNavigationActive } from "@/components/tv/spatial";
import { buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { iconButtonVariants } from "@/components/ui/icon-button";
import { remoteAction, useCapability, useDeviceTier } from "@/lib/device";
import { scrimVariants } from "@/lib/motion/presets";
import { durationSec, easing } from "@/lib/motion/tokens";
import { PITCH } from "@/lib/pitch/content";
import { clampSlide, PITCH_SLIDES, slideChapter, slideTitle } from "@/lib/pitch/slides";
import { cn } from "@/lib/utils/cn";

import { PitchSlideView } from "./pitch-slides";

export interface PitchDeckProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Devuelve el foco al botón que abrió el pitch (Radix no lo conoce: no es un Trigger). */
  onReturnFocus?: () => void;
  /** Diapositiva con la que abre (por defecto, la primera). */
  initialSlide?: number;
}

const TOTAL = PITCH_SLIDES.length;

/**
 * Entrada de cada diapositiva: se corre un poco en el sentido en que se avanza y sus bloques
 * entran escalonados (Reveal). Con movimiento reducido, o en equipos `lite`, solo un fundido.
 */
function slideVariants(calm: boolean): Variants {
  if (calm) {
    const fade = { duration: durationSec.reduced, ease: "linear" } as const;
    return {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: fade },
      exit: { opacity: 0, transition: fade },
    };
  }
  return {
    hidden: (direction: number) => ({ opacity: 0, x: direction * 28 }),
    visible: {
      opacity: 1,
      x: 0,
      transition: {
        duration: durationSec.slow,
        ease: easing.emphasized,
        staggerChildren: 0.05,
        delayChildren: 0.04,
      },
    },
    exit: (direction: number) => ({
      opacity: 0,
      x: direction * -18,
      transition: { duration: durationSec.fast, ease: easing.exit },
    }),
  };
}

/**
 * El pitch de Flow Aura en diapositivas, a pantalla completa. Se pasa con los botones, las
 * flechas del teclado o del control remoto (y Inicio/Fin); Esc o Atrás lo cierran. Mientras
 * está abierto el foco queda adentro y la navegación espacial de la TV se suspende: las
 * flechas son del pitch.
 */
export function PitchDeck({ open, onOpenChange, onReturnFocus, initialSlide = 0 }: PitchDeckProps) {
  const locale = useLocale();
  const copy = PITCH[locale];
  const t = copy.ui;
  const tv = useDeviceTier() === "tv";
  const reduce = usePrefersReducedMotion();
  const lite = useCapability() === "lite";
  const calm = reduce || lite;
  const [[index, direction], setPosition] = useState<[number, number]>([
    clampSlide(initialSlide),
    1,
  ]);
  const nextRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const slide = PITCH_SLIDES[index]!;
  const chapterId = slideChapter(slide);
  const chapter = chapterId ? copy.chapters[chapterId] : null;
  const title = slideTitle(copy, slide, locale);
  const first = index === 0;
  const last = index === TOTAL - 1;

  const go = (target: number) => {
    const next = clampSlide(target);
    if (next === index) return;
    setPosition([next, next > index ? 1 : -1]);
  };

  // En TV las flechas mueven el foco espacial de toda la app: mientras el pitch está abierto
  // las maneja el pitch.
  useEffect(() => {
    if (!tv || !open) return;
    setSpatialNavigationActive(false);
    return () => setSpatialNavigationActive(true);
  }, [tv, open]);

  // Cada diapositiva arranca desde arriba (en un celular algunas scrollean).
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [index]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case "ArrowRight":
        go(index + 1);
        break;
      case "ArrowLeft":
        go(index - 1);
        break;
      case "Home":
        go(0);
        break;
      case "End":
        go(TOTAL - 1);
        break;
      case "ArrowDown":
      case "ArrowUp": {
        // En TV no hay scroll libre: arriba y abajo recorren la diapositiva si no entra.
        if (!tv) return;
        const body = bodyRef.current;
        const step = (body?.clientHeight ?? 0) * 0.45 * (event.key === "ArrowDown" ? 1 : -1);
        body?.scrollBy({ top: step, behavior: calm ? "auto" : "smooth" });
        break;
      }
      default:
        // Atrás del control remoto (Escape ya lo cierra Radix).
        if (event.key !== "Escape" && remoteAction(event) === "back") {
          onOpenChange(false);
          break;
        }
        return;
    }
    event.preventDefault();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay forceMount asChild>
              <motion.div
                variants={scrimVariants(reduce)}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="fixed inset-0 z-[95] bg-bg"
              />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content
              forceMount
              asChild
              // FocusRoot no toma el Atrás de la TV mientras haya un diálogo modal.
              aria-modal="true"
              onKeyDown={onKeyDown}
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                nextRef.current?.focus({ preventScroll: true });
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                onReturnFocus?.();
              }}
            >
              <motion.div
                data-pitch-deck
                variants={scrimVariants(reduce)}
                initial="hidden"
                animate="visible"
                exit="exit"
                className={cn(
                  "fixed inset-0 z-[95] flex flex-col overflow-hidden bg-bg text-text-primary outline-none",
                  "px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]",
                  "sm:px-8 sm:pt-5 sm:pb-5 lg:px-12",
                  "tv:px-(--safe-x) tv:py-(--safe-y)",
                )}
              >
                <Backdrop />
                <DialogPrimitive.Title className="sr-only">{t.title}</DialogPrimitive.Title>
                <DialogPrimitive.Description className="sr-only">
                  {t.description}
                </DialogPrimitive.Description>

                <Progress index={index} label={t.progress} />

                <header className="mt-3 flex min-h-12 items-center gap-4 tv:mt-4">
                  <AuraLogo title={t.flowAura} className="h-5 w-auto shrink-0 sm:h-6" />
                  <span aria-hidden className="hidden h-5 w-px bg-white/14 sm:block" />
                  <p className="hidden truncate eyebrow sm:block">
                    {chapter ? (
                      <>
                        <span className="text-aura-1">{chapter.number}</span> · {chapter.title}
                      </>
                    ) : (
                      t.title
                    )}
                  </p>
                  <p className="ml-auto hidden text-caption text-text-secondary lg:block">
                    {tv ? t.hintRemote : t.hintKeys}
                  </p>
                  <DialogPrimitive.Close
                    aria-label={t.close}
                    title={t.close}
                    className={cn(
                      iconButtonVariants({ variant: "secondary", size: "md" }),
                      "ml-auto lg:ml-0",
                    )}
                  >
                    <X aria-hidden />
                  </DialogPrimitive.Close>
                </header>

                <div
                  ref={bodyRef}
                  className="relative -mx-4 min-h-0 flex-1 [scrollbar-width:none] overflow-x-hidden overflow-y-auto px-4 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12 tv:mx-0 tv:px-0 [&::-webkit-scrollbar]:hidden"
                >
                  <AnimatePresence mode="wait" initial={false} custom={direction}>
                    <motion.section
                      key={slide.id}
                      role="group"
                      aria-roledescription={t.slide}
                      aria-label={`${index + 1} / ${TOTAL}: ${title}`}
                      data-slide={slide.id}
                      custom={direction}
                      variants={slideVariants(calm)}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      className="mx-auto flex min-h-full w-full max-w-[88rem] flex-col justify-center py-6 tv:max-w-none tv:py-4"
                    >
                      <PitchSlideView slide={slide} copy={copy} locale={locale} calm={calm} />
                    </motion.section>
                  </AnimatePresence>
                </div>

                <footer className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3 tv:mt-4">
                  <button
                    type="button"
                    onClick={() => go(index - 1)}
                    aria-disabled={first || undefined}
                    className={cn(
                      buttonVariants({ variant: "secondary", size: "md" }),
                      "justify-self-start px-4 sm:px-6",
                      first && "cursor-default opacity-40 hover:bg-transparent",
                    )}
                  >
                    <ChevronLeft aria-hidden />
                    <span>{t.previous}</span>
                  </button>
                  <p
                    aria-live="polite"
                    aria-atomic="true"
                    data-pitch-counter
                    className="font-display text-body font-semibold text-text-secondary tabular-nums tv:text-lead"
                  >
                    <span aria-hidden>
                      <span className="text-text-primary">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {" / "}
                      {String(TOTAL).padStart(2, "0")}
                    </span>
                    <span className="sr-only">{t.counter(index + 1, TOTAL, title)}</span>
                  </p>
                  <button
                    ref={nextRef}
                    type="button"
                    onClick={() => go(index + 1)}
                    aria-disabled={last || undefined}
                    className={cn(
                      buttonVariants({ variant: "primary", size: "md" }),
                      "justify-self-end px-4 sm:px-6",
                      last && "cursor-default opacity-40 hover:brightness-100",
                    )}
                  >
                    <span>{t.next}</span>
                    <ChevronRight aria-hidden />
                  </button>
                </footer>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </Dialog>
  );
}

/** Barra de avance en segmentos, uno por diapositiva (como las historias). */
function Progress({ index, label }: { index: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={TOTAL}
      aria-valuenow={index + 1}
      className="flex gap-1 tv:gap-1.5"
    >
      {PITCH_SLIDES.map((slide, i) => (
        <span key={slide.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/12">
          <span
            className={cn(
              "block h-full origin-left rounded-full bg-aura transition-transform duration-(--duration-base) ease-(--ease-standard)",
              i <= index ? "scale-x-100" : "scale-x-0",
            )}
          />
        </span>
      ))}
    </div>
  );
}

/** Luz ambiente del pitch: los halos de marca, sin blur (el fondo es opaco). */
function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 aura-mesh opacity-90" />
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_120%,color-mix(in_oklab,var(--aura-3)_14%,transparent),transparent_70%)]" />
    </div>
  );
}
