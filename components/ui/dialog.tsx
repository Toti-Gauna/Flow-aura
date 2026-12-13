"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { usePrefersReducedMotion } from "@/components/motion/use-reduced-motion";
import { scrimVariants, surfaceVariants } from "@/lib/motion/presets";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils/cn";

import { IconButton } from "./icon-button";
import { OverlayContext, useOverlay } from "./overlay-context";
import { useControllableState } from "./use-controllable-state";

export interface DialogProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

/**
 * Raíz del diálogo. El estado abierto se comparte para animar la salida con motion. Abrir y
 * cerrar suenan acá (`open` / `close`), así que valen también para los sheets.
 */
export function Dialog({ open, defaultOpen = false, onOpenChange, children }: DialogProps) {
  const [isOpen, setOpen] = useControllableState(open, defaultOpen, onOpenChange);
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    if (wasOpen.current === isOpen) return;
    wasOpen.current = isOpen;
    playSound(isOpen ? "open" : "close");
  }, [isOpen]);
  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={setOpen}>
      <OverlayContext.Provider value={{ open: isOpen, setOpen }}>
        {children}
      </OverlayContext.Provider>
    </DialogPrimitive.Root>
  );
}

export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/** Velo oscuro detrás de dialogs y sheets (el blur lo pone el panel de vidrio, una sola capa). */
export function Scrim() {
  const reduce = usePrefersReducedMotion();
  return (
    <DialogPrimitive.Overlay forceMount asChild>
      <motion.div
        variants={scrimVariants(reduce)}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="fixed inset-0 z-50 bg-bg/72 lite:bg-bg/88"
      />
    </DialogPrimitive.Overlay>
  );
}

export interface DialogContentProps extends Omit<ComponentProps<"div">, "title"> {
  title: ReactNode;
  description?: ReactNode;
  /** Oculta la X de la esquina (el diálogo igual se cierra con Esc / Back). */
  hideClose?: boolean;
}

/** Panel central de vidrio. Título obligatorio: es el nombre accesible del diálogo. */
export function DialogContent({
  title,
  description,
  hideClose = false,
  className,
  children,
}: DialogContentProps) {
  const { open } = useOverlay("DialogContent");
  const locale = useLocale();
  const reduce = usePrefersReducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <DialogPrimitive.Portal forceMount>
          <Scrim />
          <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center px-(--safe-x) py-(--safe-y)">
            <DialogPrimitive.Content
              forceMount
              asChild
              {...(description ? {} : { "aria-describedby": undefined })}
            >
              <motion.div
                variants={surfaceVariants(reduce)}
                initial="hidden"
                animate="visible"
                exit="exit"
                className={cn(
                  "pointer-events-auto relative m-4 flex max-h-[85dvh] w-full max-w-lg flex-col gap-5 overflow-y-auto",
                  "glass-strong rounded-xl p-6 sm:p-8 tv:max-w-2xl",
                  className,
                )}
              >
                <header className="flex flex-col gap-2 pr-10">
                  <DialogPrimitive.Title className="font-display text-title text-text-primary">
                    {title}
                  </DialogPrimitive.Title>
                  {description && (
                    <DialogPrimitive.Description className="text-body text-text-secondary">
                      {description}
                    </DialogPrimitive.Description>
                  )}
                </header>
                {children}
                {!hideClose && (
                  <DialogPrimitive.Close asChild>
                    <IconButton
                      label={locale === "en" ? "Close" : "Cerrar"}
                      variant="ghost"
                      size="sm"
                      className="absolute top-4 right-4"
                    >
                      <X />
                    </IconButton>
                  </DialogPrimitive.Close>
                )}
              </motion.div>
            </DialogPrimitive.Content>
          </div>
        </DialogPrimitive.Portal>
      )}
    </AnimatePresence>
  );
}

/** Fila de acciones al pie: en mobile apiladas, la principal arriba. */
export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end", className)}
      {...props}
    />
  );
}
