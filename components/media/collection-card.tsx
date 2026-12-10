"use client";

import Image from "next/image";

import { useLocale } from "@/components/i18n/locale-provider";
import { auraGradient, auraPlaceholder } from "@/lib/aura";
import type { CollectionSummary } from "@/lib/home/types";
import { plural } from "@/lib/i18n/format";

import { CardShell } from "./card-shell";
import { CARD_SIZES } from "./card-sizes";

/** Colección temática: tres pósters en abanico sobre el degradado de su aura. */
export function CollectionCard({
  collection,
  initialFocus,
}: {
  collection: CollectionSummary;
  initialFocus?: boolean;
}) {
  const locale = useLocale();
  const count = `${collection.count} ${plural(
    locale,
    collection.count,
    locale === "en" ? { one: "title", other: "titles" } : { one: "título", other: "títulos" },
  )}`;
  return (
    <CardShell
      href={`/collection/${collection.id}`}
      focusKey={`collections:${collection.id}`}
      palette={collection.palette}
      label={`${locale === "en" ? "Collection" : "Colección"} ${collection.title}, ${count}`}
      initialFocus={initialFocus}
      activeScale={1.05}
      className="aspect-video w-72 tv:w-[23rem] desktop:w-80"
    >
      <div
        aria-hidden
        style={{ backgroundImage: auraGradient(collection.palette, 135) }}
        className="absolute inset-0 opacity-45"
      />
      <div className="absolute inset-0 bg-linear-to-r from-bg/90 via-bg/50 to-transparent" />
      <div aria-hidden className="absolute top-3 right-3 bottom-3 w-1/2">
        {collection.posters.map((src, index) => (
          <div
            key={src}
            style={{
              transform: `translateX(${(index - 1) * 34}%) rotate(${(index - 1) * 7}deg)`,
              zIndex: index === 1 ? 2 : 1,
            }}
            className="absolute inset-y-0 left-1/4 aspect-[2/3] overflow-hidden rounded-md shadow-lg ring-1 ring-white/10 transition-transform duration-(--duration-base) ease-(--ease-emphasized) group-hover/card:scale-105"
          >
            <Image
              src={src}
              alt=""
              fill
              sizes={CARD_SIZES.poster}
              placeholder={auraPlaceholder(collection.palette)}
              className="object-cover"
            />
          </div>
        ))}
      </div>
      <div className="relative flex h-full w-1/2 flex-col justify-end gap-1 p-4">
        <p className="font-display text-lead leading-tight font-bold text-text-primary">
          {collection.title}{" "}
        </p>
        <p className="text-caption text-text-secondary">{count}</p>
      </div>
    </CardShell>
  );
}
