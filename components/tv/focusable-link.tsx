"use client";

import type { ComponentProps } from "react";

import { Link } from "@/components/i18n/link";

import { useTvFocusable, type TvFocusableOptions } from "./use-tv-focusable";

export type FocusableLinkProps = ComponentProps<typeof Link> &
  Pick<TvFocusableOptions, "focusKey" | "initialFocus" | "onArrowPress" | "remember">;

/** Link navegable con el control remoto (en el resto de las plataformas, un Link común). */
export function FocusableLink({
  focusKey,
  initialFocus,
  onArrowPress,
  remember,
  ...props
}: FocusableLinkProps) {
  const { ref } = useTvFocusable<HTMLAnchorElement>({
    focusKey,
    initialFocus,
    onArrowPress,
    remember,
  });
  return <Link ref={ref} {...props} />;
}
