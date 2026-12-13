import { RouteTransition } from "@/components/motion";
import { FocusRoot } from "@/components/tv";

/**
 * Presentación (`/conoce`) y selector de perfiles: sin la navegación de la app. En TV, el
 * control recorre las entradas; Back en la presentación vuelve a la pantalla anterior y el
 * selector de perfiles es el inicio (Back no sale de ahí).
 */
export default function MarketingLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <FocusRoot sections={["/perfiles"]} home="/perfiles" menu={false}>
      {/* Mismos márgenes que la app: 1rem en mobile, 3rem (o el área segura) en desktop y TV. */}
      <main
        id="main"
        className="min-h-dvh aura-mesh bg-fixed [--page-inset:1.25rem] sm:[--page-inset:2.5rem] tv:[--page-inset:var(--safe-x)] desktop:[--page-inset:max(var(--safe-x),4rem)]"
      >
        <RouteTransition>{children}</RouteTransition>
      </main>
    </FocusRoot>
  );
}
