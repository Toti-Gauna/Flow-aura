import { RouteTransition } from "@/components/motion";
import { FocusRoot } from "@/components/tv";

/**
 * Ingresar, crear cuenta y activar una TV: pantallas sin la navegación de la app. En TV,
 * Back vuelve a la pantalla anterior.
 */
export default function AuthLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <FocusRoot sections={[]} home="/perfiles" menu={false}>
      <main
        id="main"
        className="min-h-dvh aura-mesh bg-fixed [--page-inset:1.25rem] sm:[--page-inset:2.5rem] tv:[--page-inset:var(--safe-x)] desktop:[--page-inset:max(var(--safe-x),4rem)]"
      >
        <RouteTransition>{children}</RouteTransition>
      </main>
    </FocusRoot>
  );
}
