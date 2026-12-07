import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Enter } from "@/components/motion/enter";
import { cn } from "@/lib/utils/cn";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  /** Acción principal (normalmente un <Button>). */
  action?: ReactNode;
  className?: string;
}

/** Estado vacío: "Tu lista está vacía", búsquedas sin resultados, errores recuperables. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <Enter
      className={cn(
        "mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-12 text-center",
        className,
      )}
    >
      <div className="glass relative grid size-20 place-items-center rounded-full">
        <div
          aria-hidden
          className="absolute inset-2 rounded-full bg-aura opacity-25 blur-xl lite:hidden"
        />
        <Icon aria-hidden className="relative size-8 text-text-primary" />
      </div>
      <h2 className="font-display text-title text-text-primary">{title}</h2>
      {description && <p className="text-body text-text-secondary">{description}</p>}
      {action && <div className="mt-2 flex flex-wrap justify-center gap-3">{action}</div>}
    </Enter>
  );
}
