"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { useLocale } from "@/components/i18n/locale-provider";
import { usePathname } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { Sheet, SheetContent } from "@/components/ui";
import { spring } from "@/lib/motion/tokens";

import { PreviewBody } from "./preview-body";
import type { PreviewItem } from "./types";

type PreviewMode = "popover" | "sheet";

interface PreviewState {
  item: PreviewItem;
  anchor: DOMRect;
  mode: PreviewMode;
}

interface PreviewControls {
  open: (item: PreviewItem, anchor: DOMRect, mode: PreviewMode) => void;
  close: () => void;
  /** Slug de la preview abierta (la tarjeta sabe si es la suya). */
  openSlug: string | null;
}

const PreviewContext = createContext<PreviewControls | null>(null);

/** Previews de la pantalla: una sola abierta a la vez. */
export function PreviewProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [opened, setOpened] = useState<(PreviewState & { pathname: string }) | null>(null);
  const close = useCallback(() => setOpened(null), []);
  const open = useCallback(
    (item: PreviewItem, anchor: DOMRect, mode: PreviewMode) =>
      setOpened({ item, anchor, mode, pathname }),
    [pathname],
  );
  // Al cambiar de pantalla la preview abierta deja de valer.
  const state = opened?.pathname === pathname ? opened : null;

  const controls = useMemo(
    () => ({ open, close, openSlug: state?.item.title.slug ?? null }),
    [open, close, state],
  );

  return (
    <PreviewContext.Provider value={controls}>
      {children}
      <PreviewPopover state={state?.mode === "popover" ? state : null} onClose={close} />
      <Sheet open={state?.mode === "sheet"} onOpenChange={(next) => !next && close()}>
        {state?.mode === "sheet" && (
          <SheetContent title={state.item.title.name} className="p-0">
            <div className="-mx-6 -mt-2 overflow-hidden rounded-lg">
              <PreviewBody item={state.item} onNavigate={close} />
            </div>
          </SheetContent>
        )}
      </Sheet>
    </PreviewContext.Provider>
  );
}

export function usePreview(): PreviewControls | null {
  return useContext(PreviewContext);
}

const POPOVER_WIDTH = 384;
const MARGIN = 16;

/** Posición de la preview flotante: centrada sobre la tarjeta y dentro de la pantalla. */
export function popoverPosition(
  anchor: Pick<DOMRect, "left" | "top" | "width" | "height">,
  viewport: { width: number; height: number },
  width = POPOVER_WIDTH,
  estimatedHeight = width * (9 / 16) + 220,
): { left: number; top: number } {
  const centerX = anchor.left + anchor.width / 2;
  const left = Math.min(
    Math.max(MARGIN, centerX - width / 2),
    Math.max(MARGIN, viewport.width - width - MARGIN),
  );
  const mediaHeight = width * (9 / 16);
  const top = Math.min(
    Math.max(MARGIN + 64, anchor.top + anchor.height / 2 - mediaHeight / 2),
    Math.max(MARGIN, viewport.height - estimatedHeight - MARGIN),
  );
  return { left, top };
}

/**
 * Preview flotante (desktop): crece desde la tarjeta con un spring y se cierra al sacar el
 * mouse, con Escape o al hacer scroll.
 */
function PreviewPopover({ state, onClose }: { state: PreviewState | null; onClose: () => void }) {
  const reduce = usePrefersReducedMotion();
  const preview = useLocale() === "en" ? "Preview" : "Vista previa";

  useEffect(() => {
    if (!state) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onClose, { passive: true, capture: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onClose, { capture: true });
    };
  }, [state, onClose]);

  if (typeof document === "undefined") return null;
  const position = state
    ? popoverPosition(state.anchor, { width: window.innerWidth, height: window.innerHeight })
    : null;
  const from = state ? Math.min(1, state.anchor.width / POPOVER_WIDTH) : 1;

  return createPortal(
    <AnimatePresence>
      {state && position && (
        <motion.div
          key={state.item.title.slug}
          role="dialog"
          aria-label={`${preview}: ${state.item.title.name}`}
          data-preview-popover=""
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: from }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: from }}
          transition={reduce ? { duration: 0.12 } : spring.snappy}
          onPointerLeave={onClose}
          style={{ left: position.left, top: position.top, width: POPOVER_WIDTH }}
          className="glass fixed z-40 origin-center overflow-hidden rounded-lg shadow-glow-lg"
        >
          <PreviewBody item={state.item} onNavigate={onClose} />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
