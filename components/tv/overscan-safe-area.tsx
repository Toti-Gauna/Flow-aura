import type { ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * Margen de overscan: en TV, 5 % por lado (`--safe-x` / `--safe-y`); en mobile, las zonas
 * seguras del notch y la barra de gestos. Nada importante se dibuja fuera.
 */
export function OverscanSafeArea({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("px-(--safe-x) py-(--safe-y)", className)} {...props} />;
}
