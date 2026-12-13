import type { Category } from "@/lib/games/generala/engine";
import { defineCopy } from "@/lib/i18n/copy";

/** Nombres de las categorías de la planilla (los comparten la tele y el celular). */
export const categoryCopy = defineCopy<Record<Category, { name: string; hint: string }>>({
  es: {
    n1: { name: "1", hint: "Suma de los 1" },
    n2: { name: "2", hint: "Suma de los 2" },
    n3: { name: "3", hint: "Suma de los 3" },
    n4: { name: "4", hint: "Suma de los 4" },
    n5: { name: "5", hint: "Suma de los 5" },
    n6: { name: "6", hint: "Suma de los 6" },
    escalera: { name: "Escalera", hint: "20 · servida 25" },
    full: { name: "Full", hint: "30 · servido 35" },
    poker: { name: "Póker", hint: "40 · servido 45" },
    generala: { name: "Generala", hint: "50" },
    doble: { name: "Doble generala", hint: "100" },
  },
  en: {
    n1: { name: "1", hint: "Sum of the 1s" },
    n2: { name: "2", hint: "Sum of the 2s" },
    n3: { name: "3", hint: "Sum of the 3s" },
    n4: { name: "4", hint: "Sum of the 4s" },
    n5: { name: "5", hint: "Sum of the 5s" },
    n6: { name: "6", hint: "Sum of the 6s" },
    escalera: { name: "Straight", hint: "20 · first roll 25" },
    full: { name: "Full house", hint: "30 · first roll 35" },
    poker: { name: "Four of a kind", hint: "40 · first roll 45" },
    generala: { name: "Generala", hint: "50" },
    doble: { name: "Double generala", hint: "100" },
  },
});

/** ¿Es una de las categorías de número (1…6)? En la planilla llevan un dado en vez de texto. */
export function faceOf(category: Category): number | null {
  return category.startsWith("n") ? Number(category.slice(1)) : null;
}
