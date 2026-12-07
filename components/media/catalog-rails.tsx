import { FocusableRail, RailItem } from "@/components/tv";
import type { Rail } from "@/lib/content/types";

import { PosterTile } from "./poster-tile";

export interface CatalogRailsProps {
  rails: readonly Rail[];
  /** El primer póster del primer rail recibe el foco al entrar a la pantalla (TV). */
  autoFocusFirst?: boolean;
}

/** Rails de pósters navegables. */
export function CatalogRails({ rails, autoFocusFirst = true }: CatalogRailsProps) {
  return (
    <div className="flex flex-col gap-8 tv:gap-10">
      {rails.map((rail, railIndex) => (
        <FocusableRail key={rail.id} id={rail.id} title={rail.title}>
          {rail.items.map((title, index) => (
            <RailItem key={title.id}>
              <PosterTile
                title={title}
                railId={rail.id}
                initialFocus={autoFocusFirst && railIndex === 0 && index === 0}
                priority={railIndex === 0 && index < 6}
              />
            </RailItem>
          ))}
        </FocusableRail>
      ))}
    </div>
  );
}

export function CatalogRailsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-8 tv:gap-10">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex flex-col gap-3 px-(--rail-inset)">
          <div className="h-7 w-56 animate-pulse rounded-md bg-surface-2" />
          <div className="flex gap-3 overflow-hidden py-3 tv:gap-5">
            {Array.from({ length: 8 }, (_, i) => (
              <div
                key={i}
                className="aspect-[2/3] w-32 shrink-0 animate-pulse rounded-lg bg-surface-2 sm:w-40 tv:w-52 desktop:w-44"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
