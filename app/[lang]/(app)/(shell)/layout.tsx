import { AuraIntro } from "@/components/brand/aura-intro";
import { AppShell } from "@/components/navigation";
import { CatalogCredits } from "@/components/navigation/catalog-credits";

export default function ShellLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <>
      <AuraIntro />
      <AppShell>
        {children}
        <CatalogCredits />
      </AppShell>
    </>
  );
}
