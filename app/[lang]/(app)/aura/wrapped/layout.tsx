import type { ReactNode } from "react";

import { FocusRoot } from "@/components/tv";

/** "Tu año en Aura" ocupa toda la pantalla, sin la navegación principal (como el player). */
export default function WrappedLayout({ children }: { children: ReactNode }) {
  return (
    <FocusRoot sections={[]} home="/cuenta/aura" menu={false}>
      <main id="main" className="min-h-dvh bg-[#06070b]">
        {children}
      </main>
    </FocusRoot>
  );
}
