import { FlowLogo } from "@/components/brand/flow-logo";
import { cn } from "@/lib/utils/cn";

/**
 * Marca: el wordmark de Flow y, al lado, "aura" (el producto de este prototipo). En la nav
 * compacta (TV), solo el anillo con play.
 */
export function Brand({ compact = false, className }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <span className={cn("inline-flex", className)}>
        <FlowLogo variant="mark" title="" className="size-10" />
        <span className="sr-only">Flow Aura</span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <FlowLogo title="" className="h-7 w-auto" />
      <span
        aria-hidden
        className="mt-1 border-l border-white/15 pl-2.5 text-[0.6875rem] font-semibold tracking-[0.32em] text-text-secondary uppercase"
      >
        Aura
      </span>
      <span className="sr-only">Flow Aura</span>
    </span>
  );
}
