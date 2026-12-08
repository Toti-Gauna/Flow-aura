"use client";

import type { TitleSummary } from "@/lib/content/types";

import { PosterCard } from "./cards";

/** Grilla de pósters (colecciones, resultados). En TV se recorre con las flechas. */
export function TitleGrid({ id, items }: { id: string; items: readonly TitleSummary[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-x-3 gap-y-6 px-(--page-inset) sm:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] tv:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] tv:gap-x-6 tv:gap-y-10 tv:px-0">
      {items.map((title, index) => (
        <li key={title.slug}>
          <PosterCard title={title} focusKey={`${id}:${title.slug}`} fluid preload={index < 12} />
        </li>
      ))}
    </ul>
  );
}
