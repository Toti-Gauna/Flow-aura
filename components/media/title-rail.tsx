"use client";

import type { ReactNode } from "react";

import type { TitleSummary } from "@/lib/content/types";

import { CARD_ESTIMATE } from "./card-sizes";
import { LandscapeCard, PosterCard } from "./cards";
import { Rail, type RailImage } from "./rail";

export interface TitleRailProps {
  id: string;
  title: string;
  items: readonly TitleSummary[];
  card?: "poster" | "landscape";
  /** Cuántos ítems iniciales cargan su arte con prioridad. */
  eagerItems?: number;
  preloadNext?: readonly RailImage[];
  /** Acción en el encabezado del rail. */
  action?: ReactNode;
}

/** Rail de títulos con pósters o tarjetas horizontales. */
export function TitleRail({
  id,
  title,
  items,
  card = "poster",
  eagerItems = 0,
  preloadNext,
  action,
}: TitleRailProps) {
  const Card = card === "landscape" ? LandscapeCard : PosterCard;
  return (
    <Rail
      id={id}
      title={title}
      items={items}
      preloadNext={preloadNext}
      action={action}
      getKey={(item) => item.slug}
      estimateWidth={CARD_ESTIMATE[card]}
      renderItem={(item, index) => <Card title={item} preload={index < eagerItems} />}
    />
  );
}
