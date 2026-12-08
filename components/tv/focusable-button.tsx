"use client";

import type { ComponentProps } from "react";

import { useTvFocusable, type TvFocusableOptions } from "./use-tv-focusable";

export type FocusableButtonProps = ComponentProps<"button"> &
  Pick<TvFocusableOptions, "focusKey" | "initialFocus" | "onArrowPress" | "remember">;

/** Botón navegable con el control remoto (en el resto de las plataformas, un botón común). */
export function FocusableButton({
  focusKey,
  initialFocus,
  onArrowPress,
  remember,
  type = "button",
  ...props
}: FocusableButtonProps) {
  const { ref } = useTvFocusable<HTMLButtonElement>({
    focusKey,
    initialFocus,
    onArrowPress,
    remember,
    disabled: props.disabled,
  });
  return <button ref={ref} type={type} {...props} />;
}
