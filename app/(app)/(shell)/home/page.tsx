import type { Metadata } from "next";
import { Suspense } from "react";

import { CatalogRails, CatalogRailsSkeleton } from "@/components/media/catalog-rails";
import { getContentProvider } from "@/lib/content";

export const metadata: Metadata = { title: "Inicio" };

async function HomeRails() {
  const rails = await getContentProvider().getHomeRails();
  return <CatalogRails rails={rails} />;
}

export default function HomePage() {
  return (
    <div className="flex flex-col gap-6 pt-4 desktop:pt-6">
      <h1 className="sr-only">Inicio</h1>
      <Suspense fallback={<CatalogRailsSkeleton />}>
        <HomeRails />
      </Suspense>
    </div>
  );
}
