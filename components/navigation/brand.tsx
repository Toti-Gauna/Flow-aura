import { AuraLogo } from "@/components/brand/aura-logo";
import { cn } from "@/lib/utils/cn";

/** Marca: el wordmark "flow aura". En la nav compacta (TV), solo el anillo con play. */
export function Brand({ compact = false, className }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <span className={cn("inline-flex", className)}>
        <AuraLogo variant="mark" title="" className="size-10" />
        <span className="sr-only">Flow Aura</span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center", className)}>
      <AuraLogo title="" className="h-7 w-auto" />
      <span className="sr-only">Flow Aura</span>
    </span>
  );
}
