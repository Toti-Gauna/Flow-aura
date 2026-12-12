import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge no conoce la escala tipográfica propia (`text-lead`, `text-title`…): sin
 * esto la toma como un color y descarta el color real (`text-bg text-lead` perdía `text-bg`).
 * Lo mismo con las sombras glow (`shadow-glow-*`). Debe coincidir con app/globals.css.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "body", "lead", "title", "headline", "display"],
      shadow: ["glow-sm", "glow-md", "glow-lg", "depth-sm", "depth-md", "depth-lg", "lift"],
    },
  },
});

/** Combina clases condicionales y resuelve conflictos de Tailwind. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
