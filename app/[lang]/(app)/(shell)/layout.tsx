import { RouteTransition } from "@/components/motion";
import { AppShell } from "@/components/navigation";
import { CatalogCredits } from "@/components/navigation/catalog-credits";

/** La intro de marca vive en el layout raíz (corre en cada carga, en cualquier pantalla). */
export default function ShellLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <AppShell>
      {/* Solo cambia el contenido: la navegación queda quieta entre pantallas. */}
      <RouteTransition>{children}</RouteTransition>
      <CatalogCredits />
    </AppShell>
  );
}
