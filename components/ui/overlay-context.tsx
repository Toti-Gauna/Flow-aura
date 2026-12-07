"use client";

import { createContext, useContext } from "react";

export interface OverlayState {
  open: boolean;
  setOpen: (open: boolean) => void;
}

/** Estado de apertura compartido entre la raíz de un overlay y su contenido animado. */
export const OverlayContext = createContext<OverlayState | null>(null);

export function useOverlay(component: string): OverlayState {
  const state = useContext(OverlayContext);
  if (!state) throw new Error(`<${component}> debe usarse dentro de su raíz.`);
  return state;
}
