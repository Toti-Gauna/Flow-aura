"use client";

import { useEffect } from "react";

import { usePathname } from "@/components/i18n/navigation";
import { usePrefersReducedMotion } from "@/components/motion";
import { useDeviceTier } from "@/lib/device";

import { rememberFocus, requestInitialFocus } from "./focus-memory";
import { railScrollTarget, rowScrollTarget } from "./scroll";
import { useFocusable, type UseFocusableConfig } from "./spatial";

export interface TvFocusableOptions {
  /** Clave estable (p. ej. `rail-top10:ecos-de-neon`): permite recordar y restaurar el foco. */
  focusKey?: string;
  /** Recibe el foco al llegar a la pantalla (si no hay uno recordado). */
  initialFocus?: boolean;
  disabled?: boolean;
  /** OK/Enter. Por defecto hace click en el elemento (links y botones funcionan igual). */
  onEnterPress?: () => void;
  onArrowPress?: UseFocusableConfig["onArrowPress"];
  /** Recordar este elemento como el foco de contenido de la pantalla (no en menús). */
  remember?: boolean;
}

/** Scroll que acompaña al foco: horizontal dentro del rail y vertical para la fila. */
function followFocus(node: HTMLElement, smooth: boolean): void {
  const behavior: ScrollBehavior = smooth ? "smooth" : "auto";
  const scroller = node.closest<HTMLElement>("[data-rail-scroller]");
  if (scroller) {
    const item = node.closest<HTMLElement>("[data-rail-item]") ?? node;
    const itemLeft =
      item.getBoundingClientRect().left -
      scroller.getBoundingClientRect().left +
      scroller.scrollLeft;
    const left = railScrollTarget(itemLeft, scroller.clientWidth, scroller.scrollWidth);
    scroller.scrollTo({ left, behavior });
  }
  if (node.closest("[data-focus-static]")) return;
  const row = node.closest<HTMLElement>("[data-focus-row]") ?? node;
  const rect = row.getBoundingClientRect();
  const top = rowScrollTarget(
    rect.top + window.scrollY,
    rect.height,
    window.innerHeight,
    document.documentElement.scrollHeight,
  );
  window.scrollTo({ top, behavior });
}

/**
 * Elemento navegable con el control remoto. Fuera de TV no participa (focusable: false) y
 * el elemento sigue funcionando con mouse, touch y Tab como cualquier otro.
 */
export function useTvFocusable<E extends HTMLElement = HTMLElement>(
  options: TvFocusableOptions = {},
) {
  const tv = useDeviceTier() === "tv";
  const pathname = usePathname();
  const reducedMotion = usePrefersReducedMotion();
  const { onEnterPress, onArrowPress, initialFocus, disabled, remember = true } = options;

  const result = useFocusable<E>({
    focusKey: options.focusKey,
    focusable: tv && !disabled,
    onEnterPress: () => {
      if (onEnterPress) onEnterPress();
      else result.ref.current?.click();
    },
    onArrowPress,
    onFocus: (layout) => {
      if (remember) rememberFocus(pathname, result.focusKey);
      followFocus(layout.node, !reducedMotion);
    },
  });

  // Norigin marca el nodo con `data-focused` y solo lo quita al perder el foco. Next deja
  // ocultas (Activity) las pantallas anteriores: sin esto, al volver conservarían la marca.
  const { ref } = result;
  useEffect(() => {
    const node = ref.current;
    return () => node?.removeAttribute("data-focused");
  }, [ref]);

  useEffect(() => {
    if (tv && initialFocus) requestInitialFocus(pathname, result.focusKey);
  }, [tv, initialFocus, pathname, result.focusKey]);

  return { ...result, tv };
}
