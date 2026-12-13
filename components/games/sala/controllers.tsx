"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

import type { SalaSeat } from "./use-sala";

export interface ControllerProps {
  sala: SalaSeat;
}

/**
 * El control de cada juego en el celular, por `slug` (el `game` de la sala). Se cargan a
 * pedido: el celular solo baja el del juego que se está jugando.
 */
export const CONTROLLERS: Readonly<Record<string, ComponentType<ControllerProps>>> = {
  generala: dynamic(() => import("@/components/games/generala/controller")),
  ludo: dynamic(() => import("@/components/games/ludo/controller")),
  "gran-barrio": dynamic(() => import("@/components/games/gran-barrio/controller")),
  ruleta: dynamic(() => import("@/components/games/ruleta/controller")),
  sabelotodo: dynamic(() => import("@/components/games/sabelotodo/controller")),
};
