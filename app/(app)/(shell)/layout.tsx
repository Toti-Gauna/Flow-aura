import { FlowIntro } from "@/components/brand/flow-intro";
import { AppShell } from "@/components/navigation";
import { CatalogCredits } from "@/components/navigation/catalog-credits";

export default function ShellLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <FlowIntro />
      <AppShell>
        {children}
        <CatalogCredits />
      </AppShell>
    </>
  );
}
