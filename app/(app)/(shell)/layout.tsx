import { AppShell } from "@/components/navigation";
import { CatalogCredits } from "@/components/navigation/catalog-credits";

export default function ShellLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell>
      {children}
      <CatalogCredits />
    </AppShell>
  );
}
