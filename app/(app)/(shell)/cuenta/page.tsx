import type { Metadata } from "next";

import { AccountScreen } from "@/components/accounts/account-screen";

export const metadata: Metadata = { title: "Mi cuenta" };

export default function AccountPage() {
  return (
    <div className="flex flex-col gap-8 px-(--page-inset) pt-6 pb-10 tv:px-0 tv:pt-0 desktop:pt-10">
      <h1 className="font-display text-display font-semibold">Mi cuenta</h1>
      <AccountScreen />
    </div>
  );
}
