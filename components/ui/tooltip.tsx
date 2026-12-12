"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

export const TooltipProvider = TooltipPrimitive.Provider;

export interface TooltipProps {
  content: ReactNode;
  /** El disparador: debe aceptar ref y eventos (un Button, IconButton…). */
  children: ReactNode;
  side?: TooltipPrimitive.TooltipContentProps["side"];
  align?: TooltipPrimitive.TooltipContentProps["align"];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/**
 * Etiqueta flotante de vidrio. Aparece con hover y con foco de teclado/control remoto.
 * Requiere <UIProvider> (o <TooltipProvider>) arriba en el árbol.
 */
export function Tooltip({
  content,
  children,
  side = "top",
  align = "center",
  open,
  defaultOpen,
  onOpenChange,
  className,
}: TooltipProps) {
  return (
    <TooltipPrimitive.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align={align}
          sideOffset={8}
          collisionPadding={12}
          className={cn(
            "glass-strong z-50 max-w-xs rounded-md px-3 py-1.5 text-caption font-medium text-text-primary",
            "origin-(--radix-tooltip-content-transform-origin)",
            "data-[state=closed]:animate-ui-pop-out data-[state=delayed-open]:animate-ui-pop-in data-[state=instant-open]:animate-ui-pop-in",
            "tv:px-4 tv:py-2",
            className,
          )}
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
