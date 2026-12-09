import type { Metadata } from "next";

import { PartyJoin } from "@/components/party/party-join";

export const metadata: Metadata = { title: "Sumate a una Watch Party" };

/** Sumarse a una Watch Party con el código (o el QR del anfitrión). */
export default function PartyPage() {
  return <PartyJoin />;
}
