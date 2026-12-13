import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge no conoce la escala tipográfica propia (`text-lead`, `text-title`…): sin
 * esto la toma como un color y descarta el color real (`text-bg text-lead` perdía `text-bg`).
 * Debe coincidir con app/globals.css. No hay sombras en el sistema (ver DESIGN_SYSTEM.md):
 * la escala `shadow-*` está anulada en el tema.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "body", "lead", "title", "headline", "display"],
    },
  },
});

/** Combina clases condicionales y resuelve conflictos de Tailwind. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
