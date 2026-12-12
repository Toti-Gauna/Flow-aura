import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { focusGlow } from "./focus";

export interface ChipProps extends Omit<ComponentProps<"button">, "onChange"> {
  /** Estado de filtro activo. Sin `selected` el chip es una acción simple. */
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  icon?: ReactNode;
}

/** Filtro o sugerencia compacta (géneros, idiomas, búsquedas recientes). */
export function Chip({
  selected,
  onSelectedChange,
  icon,
  className,
  children,
  onClick,
  type,
  ...props
}: ChipProps) {
  return (
    <button
      type={type ?? "button"}
      aria-pressed={selected}
      data-selected={selected || undefined}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented && selected !== undefined) onSelectedChange?.(!selected);
      }}
      className={cn(
        "glass-flat inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5",
        "text-caption font-medium text-text-secondary",
        "transition-[background-color,color,border-color,box-shadow,transform] duration-(--duration-fast) ease-(--ease-standard)",
        "hover:bg-white/12 hover:text-text-primary active:scale-[0.97]",
        "disabled:pointer-events-none disabled:opacity-40",
        "tv:min-h-11 tv:px-5 tv:focus-visible:scale-[1.06]",
        focusGlow,
        "data-selected:bg-aura-1/24 data-selected:text-text-primary data-selected:shadow-glow-sm",
        "data-selected:inset-ring data-selected:inset-ring-aura-1/70",
        "[&_svg]:size-4 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
