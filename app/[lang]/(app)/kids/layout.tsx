import { AuraScope } from "@/components/aura";
import { FocusRoot } from "@/components/tv";
import { cn } from "@/lib/utils/cn";

/**
 * Kids tiene su propio marco: sin la navegación principal (se sale con PIN o una cuenta),
 * fondo de colores y esquinas redondeadas. En TV, Back no sale de acá.
 */
export default function KidsLayout({ children }: LayoutProps<"/[lang]/kids">) {
  return (
    <FocusRoot sections={["/kids"]} home="/kids" menu={false}>
      <AuraScope
        className={cn(
          "[--page-inset:1rem] [--rail-inset:var(--page-inset)] tv:[--rail-inset:0rem] desktop:[--page-inset:max(var(--safe-x),3rem)]",
          "min-h-dvh bg-[radial-gradient(120%_80%_at_10%_0%,#4b1d8f_0%,transparent_60%),radial-gradient(90%_70%_at_100%_10%,#0f5f8c_0%,transparent_55%),linear-gradient(180deg,#24124a,#120a2a)]",
        )}
      >
        <main id="main" className="min-h-dvh tv:px-(--safe-x) tv:py-(--safe-y)">
          {children}
        </main>
      </AuraScope>
    </FocusRoot>
  );
}
