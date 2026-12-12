import type { ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

/** Tecla o botón del control remoto en ayudas contextuales ("Pulsá OK para reproducir"). */
export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "inline-flex h-6 min-w-6 items-center justify-center rounded-sm bg-white/8 px-1.5 inset-ring inset-ring-white/16",
        "font-sans text-caption font-medium text-text-secondary",
        "shadow-[inset_0_-1px_0_0_rgb(255_255_255/0.1)] [&_svg]:size-3.5",
        className,
      )}
      {...props}
    />
  );
}
