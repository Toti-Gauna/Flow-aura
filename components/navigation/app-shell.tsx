import type { ReactNode } from "react";

import { AuraScope } from "@/components/aura";
import { GamificationToasts } from "@/components/gamification/gamification-toasts";
import { GestureControl } from "@/components/gestures/gesture-control";
import { PitchLauncher } from "@/components/pitch/pitch-launcher";
import { FocusRoot } from "@/components/tv";
import { cn } from "@/lib/utils/cn";

import { BottomTabBar } from "./bottom-tab-bar";
import { HOME_HREF, SECTION_HREFS } from "./nav-items";
import { TopNav } from "./top-nav";
import { TvSideNav } from "./tv-side-nav";

/**
 * Estructura común de la app. Las tres navegaciones se renderizan siempre y el CSS muestra
 * la de la plataforma (`data-device`, fijado antes del primer pintado): no hay salto de
 * layout ni depende de que React haya hidratado.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <FocusRoot sections={SECTION_HREFS} home={HOME_HREF}>
      <AuraScope
        className={cn(
          "[--page-inset:1rem] [--rail-inset:var(--page-inset)] desktop:[--page-inset:max(var(--safe-x),3rem)]",
          "[--tv-nav-collapsed:calc(var(--safe-x)+5.5rem)] [--tv-nav-expanded:calc(var(--safe-x)+18rem)] tv:[--rail-inset:0rem]",
        )}
      >
        <TopNav />
        <TvSideNav />
        <main
          id="main"
          className={cn(
            "min-h-dvh overflow-x-clip pt-[max(env(safe-area-inset-top),1rem)] pb-[calc(6.5rem+env(safe-area-inset-bottom))]",
            "desktop:pt-20 desktop:pb-16",
            "tv:py-(--safe-y) tv:pr-(--safe-x) tv:pl-[calc(var(--tv-nav-collapsed)+1.5rem)]",
          )}
        >
          {children}
        </main>
        <BottomTabBar />
      </AuraScope>
      {/* Fuera del aura (que aísla su apilamiento): el panel queda por encima de las vistas
          previas de las tarjetas, que se abren en el body. */}
      {/* El pitch de producto va con los otros botones flotantes (voz y gestos). */}
      <GestureControl actions={<PitchLauncher />} />
      <GamificationToasts />
    </FocusRoot>
  );
}
