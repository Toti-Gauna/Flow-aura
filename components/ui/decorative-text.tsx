import { cn } from "@/lib/utils/cn";

/**
 * Texto puramente decorativo (iniciales de un avatar, el número grabado en una carta): se pinta
 * con `content` de CSS y queda fuera del árbol accesible, así el nombre del control que lo
 * contiene coincide con su texto visible real (WCAG 2.5.3) y el lector no lo repite.
 */
export function DecorativeText({ text, className }: { text: string; className?: string }) {
  return (
    <span
      aria-hidden
      data-text={text}
      className={cn("before:content-[attr(data-text)]", className)}
    />
  );
}
