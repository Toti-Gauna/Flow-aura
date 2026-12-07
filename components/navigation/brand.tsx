import { cn } from "@/lib/utils/cn";

/** Marca tipográfica: "Flow Aura" con el gradiente aura (sin logo de terceros). */
export function Brand({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cn("font-display font-semibold tracking-tight", className)}>
      {compact ? (
        <span aria-hidden className="text-aura">
          FA
        </span>
      ) : (
        <>
          <span className="text-text-primary">Flow </span>
          <span className="text-aura">Aura</span>
        </>
      )}
      {compact && <span className="sr-only">Flow Aura</span>}
    </span>
  );
}
