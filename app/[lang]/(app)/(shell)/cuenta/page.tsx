import { AccountScreen } from "@/components/accounts/account-screen";
import { AuraSummaryCard } from "@/components/gamification/aura-summary-card";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Mi cuenta" },
  en: { title: "My account" },
});

export default async function AccountPage() {
  const locale = await getLocale();
  return (
    <div className="flex flex-col gap-8 px-(--page-inset) pt-6 pb-10 tv:px-0 tv:pt-0 desktop:pt-10">
      <h1 className="font-display text-display font-semibold">
        {locale === "en" ? "My account" : "Mi cuenta"}
      </h1>
      {/* Tu Aura es del usuario: se entra desde acá (con o sin cuenta). */}
      <AuraSummaryCard />
      <AccountScreen />
    </div>
  );
}
