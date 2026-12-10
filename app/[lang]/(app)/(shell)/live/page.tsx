import { LiveGuide } from "@/components/live/live-guide";
import { getContentProvider } from "@/lib/content";
import { catalog } from "@/lib/content/mock/catalog";
import { compactEpgTitles } from "@/lib/content/mock/epg";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "En vivo" },
  en: { title: "Live" },
});

export default async function LivePage() {
  const locale = await getLocale();
  const channels = await getContentProvider(locale).getChannels();
  return (
    <LiveGuide
      channels={channels}
      titles={compactEpgTitles(catalog(locale).map((entry) => entry.title))}
    />
  );
}
