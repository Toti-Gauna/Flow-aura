"use client";

import { ViewTransition, type ReactNode } from "react";

import { useCapability, useDeviceTier } from "@/lib/device";
import { ROUTE_TRANSITION_TYPE } from "@/lib/motion/tokens";

/**
 * Transición entre pantallas con la View Transitions API (`<ViewTransition>` de React, que
 * Next 16 activa en cada navegación). Envuelve el contenido de un layout: al navegar con
 * `Link` o `router.push` (que marcan la navegación con el tipo `route`), la pantalla anterior
 * se funde y la nueva entra subiendo unos píxeles (`::view-transition-*(.route)` en
 * globals.css). La navegación del shell queda afuera del recorte y no se mueve.
 *
 * - Solo anima capturas del navegador con opacidad y transform: 60 fps.
 * - Con `prefers-reduced-motion`, el CSS lo deja en un fundido de 120 ms.
 * - En `lite` y en TV no se pide la transición (capturar la pantalla es caro en esos equipos).
 * - Sin soporte del navegador, la navegación funciona igual, sin animación.
 * - Las actualizaciones que no son una navegación (Suspense, `router.refresh()`) no animan.
 */
export function RouteTransition({ children }: { children: ReactNode }) {
  const lite = useCapability() === "lite";
  const tv = useDeviceTier() === "tv";
  const name = lite || tv ? "none" : "route";
  const byType = { default: "none", [ROUTE_TRANSITION_TYPE]: name };
  return (
    <ViewTransition default="none" enter={byType} exit={byType} update={byType}>
      {children}
    </ViewTransition>
  );
}
