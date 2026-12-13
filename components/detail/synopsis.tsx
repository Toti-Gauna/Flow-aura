"use client";

import { useEffect, useRef, useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { cn } from "@/lib/utils/cn";

/**
 * Sinopsis de la ficha: hasta tres líneas. Si el texto no entra, "Más" lo despliega entero
 * (y "Menos" lo vuelve a recortar).
 */
export function Synopsis({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  const en = useLocale() === "en";

  useEffect(() => {
    const node = ref.current;
    if (!node || expanded) return;
    const measure = () => setClamped(node.scrollHeight > node.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [expanded, text]);

  return (
    <div className={cn("flex flex-col items-start gap-1", className)}>
      <p ref={ref} className={cn("text-body text-text-primary/90", !expanded && "line-clamp-3")}>
        {text}
      </p>
      {(clamped || expanded) && (
        <FocusableButton
          focusKey="detail:synopsis"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="-mx-2 min-h-8 rounded-full px-2 text-body font-semibold text-text-primary underline-offset-4 hover:underline"
        >
          {expanded ? (en ? "Less" : "Menos") : en ? "More" : "Más"}
        </FocusableButton>
      )}
    </div>
  );
}
