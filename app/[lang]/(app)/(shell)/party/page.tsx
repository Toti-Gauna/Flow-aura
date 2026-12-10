import { PartyJoin } from "@/components/party/party-join";
import { localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Sumate a una Watch Party" },
  en: { title: "Join a Watch Party" },
});

/** Sumarse a una Watch Party con el código (o el QR del anfitrión). */
export default function PartyPage() {
  return <PartyJoin />;
}
