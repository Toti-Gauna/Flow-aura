"use client";

import { Delete, Space, X } from "lucide-react";

import { useCopy } from "@/components/i18n/locale-provider";
import { FocusableButton } from "@/components/tv";
import { defineCopy } from "@/lib/i18n/copy";
import { cn } from "@/lib/utils/cn";

const ROWS = ["abcdefg", "hijklmn", "ñopqrst", "uvwxyz-", "1234567", "890"] as const;

const copy = defineCopy({
  es: {
    keyboard: "Teclado en pantalla",
    hyphen: "Guion",
    space: "Espacio",
    delete: "Borrar",
    clear: "Limpiar búsqueda",
  },
  en: {
    keyboard: "On-screen keyboard",
    hyphen: "Hyphen",
    space: "Space",
    delete: "Delete",
    clear: "Clear search",
  },
});

const key =
  "flex h-12 items-center justify-center rounded-lg bg-white/6 text-lead font-medium text-text-primary uppercase transition-[background-color,transform,box-shadow] duration-(--duration-fast) data-[focused=true]:scale-110 data-[focused=true]:bg-aura-1 data-[focused=true]:text-bg data-[focused=true]:shadow-glow-md";

/**
 * Teclado en pantalla para TV: se recorre con las flechas y OK escribe. Las teclas de
 * acción (espacio, borrar, limpiar) quedan abajo, como en los teclados de las consolas.
 */
export function TvKeyboard({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const t = useCopy(copy);
  return (
    <div
      role="group"
      aria-label={t.keyboard}
      data-focus-row
      className={cn("grid w-[26rem] grid-cols-7 gap-2", className)}
    >
      {ROWS.flatMap((row) => [...row]).map((letter) => (
        <FocusableButton
          key={letter}
          focusKey={`keyboard:${letter}`}
          initialFocus={letter === "a"}
          aria-label={letter === "-" ? t.hyphen : letter.toUpperCase()}
          className={key}
          onClick={() => onChange(value + letter)}
        >
          {letter}
        </FocusableButton>
      ))}
      <FocusableButton
        focusKey="keyboard:space"
        aria-label={t.space}
        className={cn(key, "col-span-2")}
        onClick={() => onChange(value.endsWith(" ") || !value ? value : `${value} `)}
      >
        <Space aria-hidden className="size-6" />
      </FocusableButton>
      <FocusableButton
        focusKey="keyboard:delete"
        aria-label={t.delete}
        className={cn(key, "col-span-1")}
        onClick={() => onChange(value.slice(0, -1))}
      >
        <Delete aria-hidden className="size-6" />
      </FocusableButton>
      <FocusableButton
        focusKey="keyboard:clear"
        aria-label={t.clear}
        className={cn(key, "col-span-1")}
        onClick={() => onChange("")}
      >
        <X aria-hidden className="size-6" />
      </FocusableButton>
    </div>
  );
}
