"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useDragControls,
  type PanInfo,
  type Variants,
} from "motion/react";
import type { ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { reducedTransition } from "@/lib/motion/presets";
import { durationSec, easing, spring } from "@/lib/motion/tokens";
import { cn } from "@/lib/utils/cn";

import { Dialog, Scrim, type DialogProps } from "./dialog";
import { IconButton } from "./icon-button";
import { useOverlay } from "./overlay-context";

/** Distancia (px) o velocidad (px/s) hacia abajo a partir de la cual soltar cierra el sheet. */
export const SHEET_DISMISS_OFFSET = 120;
export const SHEET_DISMISS_VELOCITY = 500;

/** Decide si un arrastre del sheet inferior termina cerrándolo. */
export function shouldDismissSheet(offsetY: number, velocityY: number): boolean {
  return offsetY > SHEET_DISMISS_OFFSET || (offsetY > 0 && velocityY > SHEET_DISMISS_VELOCITY);
}

export type SheetSide = "bottom" | "right";

function sheetVariants(side: SheetSide, reduce: boolean): Variants {
  if (reduce) {
    return {
      hidden: { opacity: 0 },
      visible: { opacity: 1, transition: reducedTransition },
      exit: { opacity: 0, transition: reducedTransition },
    };
  }
  const away = side === "bottom" ? { y: "100%" } : { x: "100%" };
  const home = side === "bottom" ? { y: 0 } : { x: 0 };
  return {
    hidden: away,
    visible: { ...home, transition: spring.smooth },
    exit: { ...away, transition: { duration: durationSec.base, ease: easing.exit } },
  };
}

/** Raíz del sheet: misma API que <Dialog>. */
export function Sheet(props: DialogProps) {
  return <Dialog {...props} />;
}

export { DialogClose as SheetClose, DialogTrigger as SheetTrigger } from "./dialog";

export interface SheetContentProps {
  title: ReactNode;
  description?: ReactNode;
  /** "bottom" (mobile, arrastrable) o "right" (panel lateral en desktop/TV). */
  side?: SheetSide;
  className?: string;
  children?: ReactNode;
}

/**
 * Panel deslizable. El inferior se cierra arrastrando la manija hacia abajo; el arrastre
 * arranca solo desde la manija para no robarle el scroll al contenido.
 */
export function SheetContent({
  title,
  description,
  side = "bottom",
  className,
  children,
}: SheetContentProps) {
  const { open, setOpen } = useOverlay("SheetContent");
  const locale = useLocale();
  const reduce = usePrefersReducedMotion();
  const dragControls = useDragControls();
  const draggable = side === "bottom";

  return (
    <AnimatePresence>
      {open && (
        <DialogPrimitive.Portal forceMount>
          <Scrim />
          <DialogPrimitive.Content
            forceMount
            asChild
            {...(description ? {} : { "aria-describedby": undefined })}
          >
            <motion.div
              data-side={side}
              variants={sheetVariants(side, reduce)}
              initial="hidden"
              animate="visible"
              exit="exit"
              drag={draggable ? "y" : false}
              dragControls={dragControls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.8 }}
              onDragEnd={(_event: PointerEvent, info: PanInfo) => {
                if (shouldDismissSheet(info.offset.y, info.velocity.y)) {
                  setOpen(false);
                }
              }}
              className={cn(
                "glass-strong fixed z-50 flex flex-col outline-none",
                side === "bottom" &&
                  "inset-x-0 bottom-0 max-h-[90dvh] rounded-t-xl pb-[max(1.5rem,env(safe-area-inset-bottom))]",
                side === "right" &&
                  "inset-y-0 right-0 w-full max-w-md rounded-l-xl pt-(--safe-y) pr-(--safe-x) tv:max-w-xl",
                className,
              )}
            >
              {draggable && (
                <div
                  aria-hidden
                  onPointerDown={(event) => dragControls.start(event)}
                  className="flex h-8 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
                >
                  <span className="h-1.5 w-12 rounded-full bg-white/30" />
                </div>
              )}
              <header className={cn("flex items-start gap-4 px-6", draggable ? "pt-1" : "pt-6")}>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <DialogPrimitive.Title className="font-display text-title text-text-primary">
                    {title}
                  </DialogPrimitive.Title>
                  {description && (
                    <DialogPrimitive.Description className="text-body text-text-secondary">
                      {description}
                    </DialogPrimitive.Description>
                  )}
                </div>
                <DialogPrimitive.Close asChild>
                  <IconButton
                    label={locale === "en" ? "Close" : "Cerrar"}
                    variant="ghost"
                    size="sm"
                  >
                    <X />
                  </IconButton>
                </DialogPrimitive.Close>
              </header>
              <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-6 pb-2">{children}</div>
            </motion.div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      )}
    </AnimatePresence>
  );
}
