"use client";

import * as norigin from "@noriginmedia/norigin-spatial-navigation";
import {
  FocusContext,
  ROOT_FOCUS_KEY,
  SpatialNavigation,
  init,
  setFocus,
  type FocusableComponentLayout,
  type FocusDetails,
  type KeyPressDetails,
} from "@noriginmedia/norigin-spatial-navigation";
import type { RefObject } from "react";

/**
 * Puente tipado a Norigin Spatial Navigation. El paquete de React 3.3.0 publica
 * `useFocusable` sin su archivo de tipos, así que la firma se declara acá a partir de la
 * implementación (dist/index.mjs): mismas opciones y mismo valor de retorno.
 */

export interface UseFocusableConfig<P = unknown> {
  focusable?: boolean;
  saveLastFocusedChild?: boolean;
  trackChildren?: boolean;
  autoRestoreFocus?: boolean;
  forceFocus?: boolean;
  isFocusBoundary?: boolean;
  focusBoundaryDirections?: ("up" | "down" | "left" | "right")[];
  focusKey?: string;
  preferredChildFocusKey?: string;
  onEnterPress?: (props: P, details: KeyPressDetails) => void;
  onEnterRelease?: (props: P) => void;
  onArrowPress?: (direction: string, props: P, details: KeyPressDetails) => boolean;
  onFocus?: (layout: FocusableComponentLayout, props: P, details: FocusDetails) => void;
  onBlur?: (layout: FocusableComponentLayout, props: P, details: FocusDetails) => void;
  extraProps?: P;
  accessibilityLabel?: string;
}

export interface UseFocusableResult<E> {
  ref: RefObject<E | null>;
  focusSelf: (details?: FocusDetails) => void;
  focused: boolean;
  hasFocusedChild: boolean;
  focusKey: string;
}

type UseFocusable = <E extends HTMLElement = HTMLElement, P = unknown>(
  config?: UseFocusableConfig<P>,
) => UseFocusableResult<E>;

export const useFocusable = (norigin as unknown as { useFocusable: UseFocusable }).useFocusable;

export { FocusContext, ROOT_FOCUS_KEY, SpatialNavigation, setFocus };

let listening = false;

/**
 * Norigin se inicializa al cargar este módulo en el navegador, antes de que se registre
 * cualquier focusable (registrar mide el layout con el adaptador que crea `init`). Arranca
 * sin escuchar el teclado: lo activa <FocusRoot> solo en TV. No se usa `destroy()`, que
 * borra los focusables ya registrados.
 */
if (typeof window !== "undefined") {
  init({
    shouldFocusDOMNode: true,
    domNodeFocusOptions: { preventScroll: true },
    throttle: 0,
  });
  SpatialNavigation.unbindEventHandlers();
}

/**
 * Activa o suspende la navegación con flechas y OK. Fuera de TV los listeners no pueden
 * quedar: Norigin hace preventDefault de las flechas y la página no haría scroll.
 */
export function setSpatialNavigationActive(active: boolean): void {
  if (active === listening) return;
  if (active) SpatialNavigation.bindEventHandlers();
  else SpatialNavigation.unbindEventHandlers();
  listening = active;
}
