import { Suspense } from "react";

import { HomeSectionRail } from "@/components/home/home-sections";
import { HomeSkeleton } from "@/components/home/home-skeleton";
import { CARD_SIZES } from "@/components/media/card-sizes";
import { GenreNamesProvider } from "@/components/media/catalog-context";
import { HeroBillboard } from "@/components/media/hero/hero-billboard";
import { PreviewProvider } from "@/components/media/preview";
import type { RailImage } from "@/components/media/rail";
import { MobileProfileLink } from "@/components/navigation/profile-link";
import { getContentProvider } from "@/lib/content";
import { getHomeFeed, type HomeSection } from "@/lib/home";
import { getLocale, localizedMetadata } from "@/lib/i18n/server";

export const generateMetadata = localizedMetadata({
  es: { title: "Inicio" },
  en: { title: "Home" },
});

/** Arte de los primeros ítems de una sección (se precarga desde la sección anterior). */
function sectionImages(section: HomeSection | undefined, count = 6): RailImage[] {
  if (!section) return [];
  const poster = (src: string) => ({ src, sizes: CARD_SIZES.poster });
  const landscape = (src: string) => ({ src, sizes: CARD_SIZES.landscape });
  switch (section.kind) {
    case "continue":
      return section.entries.slice(0, count).map((entry) => landscape(entry.title.images.backdrop));
    case "titles":
      return section.items
        .slice(0, count)
        .map((title) =>
          section.card === "landscape"
            ? landscape(title.images.backdrop)
            : poster(title.images.poster),
        );
    case "top10":
      return section.items.slice(0, count).map((title) => poster(title.images.poster));
    case "coming-soon":
      return section.items.slice(0, count).map((item) => poster(item.title.images.poster));
    case "collections":
      return section.collections
        .slice(0, count)
        .flatMap((collection) => collection.posters.map(poster));
    case "live":
    case "games":
      return [];
  }
}

async function HomeContent() {
  const locale = await getLocale();
  const feed = await getHomeFeed(getContentProvider(locale), locale);
  return (
    <GenreNamesProvider genres={feed.genres}>
      <PreviewProvider>
        <HeroBillboard titles={feed.billboard} />
        <div className="relative z-10 -mt-10 flex flex-col gap-8 tv:-mt-8 tv:gap-6 desktop:-mt-16">
          {feed.sections.map((section, index) => (
            <HomeSectionRail
              key={section.id}
              section={section}
              eager={index === 0}
              preloadNext={sectionImages(feed.sections[index + 1])}
            />
          ))}
        </div>
      </PreviewProvider>
    </GenreNamesProvider>
  );
}

export default async function HomePage() {
  const locale = await getLocale();
  return (
    <div className="relative flex flex-col pb-8">
      <h1 className="sr-only">{locale === "en" ? "Home" : "Inicio"}</h1>
      <MobileProfileLink />
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent />
      </Suspense>
    </div>
  );
}
