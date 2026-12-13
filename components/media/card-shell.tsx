"use client";

import { motion, useMotionValue, useSpring } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { useAuraFocus } from "@/components/aura";
import { Link } from "@/components/i18n/link";
import { useRouter } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { useTvFocusable } from "@/components/tv";
import type { AuraPalette } from "@/lib/aura";
import { auraStyle } from "@/lib/aura";
import { haptic, useDeviceTier } from "@/lib/device";
import { spring } from "@/lib/motion/tokens";
import { cn } from "@/lib/utils/cn";

import { usePreview } from "./preview/preview-provider";
import type { PreviewItem } from "./preview/types";
import { useRail } from "./rail-context";

/** Foco o hover sostenido antes de precargar la ficha. */
export const PREFETCH_DELAY_MS = 300;
/** Foco o hover sostenido antes de abrir la preview. */
export const PREVIEW_DELAY_MS = 450;
/** Pulsación larga (mobile) que abre la preview en un sheet. */
export const LONG_PRESS_MS = 500;
/** Inclinación máxima siguiendo al puntero (desktop). */
const MAX_TILT_DEG = 6;

export interface CardShellProps {
  href: string;
  palette: AuraPalette;
  /** Nombre accesible del link (la tarjeta es sobre todo arte). */
  label: string;
  /** Clave de foco en TV. Por defecto `<rail>:<slug de la preview>`. */
  focusKey?: string;
  initialFocus?: boolean;
  /** Datos para la preview (popover, sheet o banda de TV). Sin preview, no se abre. */
  preview?: PreviewItem;
  /** Tamaño y proporción de la tarjeta. */
  className?: string;
  /** Escala con foco: las tarjetas grandes crecen menos. */
  activeScale?: number;
  children: ReactNode;
}

/**
 * Interacción común de las tarjetas: con foco (TV, teclado) o hover crecen con un spring,
 * brillan con su aura, se inclinan siguiendo al mouse y tiñen la página. Tras 300 ms
 * precargan la ficha y tras 450 ms abren la preview (popover en desktop, banda de datos en
 * TV). En mobile una pulsación larga abre la preview en un sheet.
 */
export function CardShell({
  href,
  palette,
  label,
  focusKey,
  initialFocus,
  preview,
  className,
  activeScale = 1.08,
  children,
}: CardShellProps) {
  const rail = useRail();
  const previews = usePreview();
  const router = useRouter();
  const device = useDeviceTier();
  const reduce = usePrefersReducedMotion();
  const tint = useAuraFocus(palette);
  const key = focusKey ?? (rail && preview ? `${rail.railId}:${preview.title.slug}` : undefined);
  const { ref } = useTvFocusable<HTMLAnchorElement>({ focusKey: key, initialFocus });

  const [active, setActive] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const longPress = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(
    null,
  );
  const suppressClick = useRef(false);

  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const rotateX = useSpring(tiltX, { stiffness: 260, damping: 30 });
  const rotateY = useSpring(tiltY, { stiffness: 260, damping: 30 });

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      if (longPress.current) clearTimeout(longPress.current.timer);
    },
    [],
  );

  const activate = (source: "focus" | "hover") => {
    setActive(true);
    clearTimers();
    if (source === "focus") tint.focus();
    else tint.hover();
    timers.current.push(setTimeout(() => router.prefetch(href), PREFETCH_DELAY_MS));
    if (!preview) return;
    timers.current.push(
      setTimeout(() => {
        const node = ref.current;
        if (!node) return;
        if (device === "tv") rail?.showInfo(preview);
        else if (source === "hover" && device === "desktop") {
          previews?.open(preview, node.getBoundingClientRect(), "popover");
        }
      }, PREVIEW_DELAY_MS),
    );
  };

  const deactivate = () => {
    setActive(false);
    clearTimers();
    tint.leave();
    tiltX.set(0);
    tiltY.set(0);
  };

  const onPointerMove = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType !== "mouse" || reduce || device !== "desktop") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    tiltX.set(-y * MAX_TILT_DEG * 2);
    tiltY.set(x * MAX_TILT_DEG * 2);
  };

  const cancelLongPress = () => {
    if (longPress.current) clearTimeout(longPress.current.timer);
    longPress.current = null;
  };

  return (
    <Link
      ref={ref}
      href={href}
      aria-label={label}
      style={auraStyle(palette)}
      draggable={false}
      onFocus={() => activate("focus")}
      onBlur={deactivate}
      onPointerEnter={(event) => event.pointerType === "mouse" && activate("hover")}
      onPointerLeave={(event) => {
        cancelLongPress();
        if (event.pointerType === "mouse") deactivate();
      }}
      onPointerMove={(event) => {
        onPointerMove(event);
        const press = longPress.current;
        if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) {
          cancelLongPress();
        }
      }}
      onPointerDown={(event) => {
        suppressClick.current = false;
        if (event.pointerType !== "touch" || !preview || !previews) return;
        const node = event.currentTarget;
        longPress.current = {
          x: event.clientX,
          y: event.clientY,
          timer: setTimeout(() => {
            longPress.current = null;
            suppressClick.current = true;
            haptic(12);
            previews.open(preview, node.getBoundingClientRect(), "sheet");
          }, LONG_PRESS_MS),
        };
      }}
      onPointerUp={cancelLongPress}
      onPointerCancel={cancelLongPress}
      onContextMenu={(event) => {
        if (suppressClick.current || longPress.current) event.preventDefault();
      }}
      onClick={(event) => {
        if (suppressClick.current) {
          event.preventDefault();
          suppressClick.current = false;
        }
      }}
      className="group/card relative block shrink-0 rounded-lg shadow-none outline-none select-none [-webkit-touch-callout:none] [perspective:900px]"
    >
      <motion.div
        data-card-active={active || undefined}
        animate={{ scale: active && !reduce ? activeScale : 1 }}
        transition={spring.snappy}
        style={reduce ? undefined : { rotateX, rotateY }}
        className={cn(
          "card-edge relative overflow-hidden rounded-lg bg-surface-2 transition-shadow duration-(--duration-base) ease-(--ease-standard)",
          // Tarjeta activa: un anillo fino del aura (luz, no sombra).
          "data-card-active:ring-1 data-card-active:ring-aura-1/60",
          "group-focus-visible/card:outline-3 group-focus-visible/card:outline-offset-3 group-focus-visible/card:outline-(--aura-1)",
          "group-data-[focused=true]/card:outline-3 group-data-[focused=true]/card:outline-offset-3 group-data-[focused=true]/card:outline-(--aura-1)",
          className,
        )}
      >
        {children}
      </motion.div>
    </Link>
  );
}
