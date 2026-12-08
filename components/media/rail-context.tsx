"use client";

import { createContext, useContext } from "react";

import type { PreviewItem } from "./preview/types";

export interface RailContextValue {
  /** Clave del rail: forma las claves de foco de sus ítems (`<railId>:<slug>`). */
  railId: string;
  /** TV: muestra en la cabecera del rail los datos del ítem con foco prolongado. */
  showInfo: (item: PreviewItem | null) => void;
}

export const RailContext = createContext<RailContextValue | null>(null);

export function useRail(): RailContextValue | null {
  return useContext(RailContext);
}
