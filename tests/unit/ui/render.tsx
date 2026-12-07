import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";

import { UIProvider } from "@/components/ui/provider";

/** Renderiza dentro de <UIProvider> con movimiento reducido (animaciones de 120 ms). */
export function renderUI(ui: ReactElement, options?: RenderOptions) {
  return render(ui, {
    wrapper: ({ children }) => <UIProvider reducedMotion="always">{children}</UIProvider>,
    ...options,
  });
}
