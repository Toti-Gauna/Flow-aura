import type { Metadata } from "next";

import { LiveGuide } from "@/components/live/live-guide";
import { getContentProvider } from "@/lib/content";
import { catalog } from "@/lib/content/mock/catalog";
import { compactEpgTitles } from "@/lib/content/mock/epg";

export const metadata: Metadata = { title: "En vivo" };

export default async function LivePage() {
  const channels = await getContentProvider().getChannels();
  return (
    <LiveGuide
      channels={channels}
      titles={compactEpgTitles(catalog().map((entry) => entry.title))}
    />
  );
}
